#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde_json::{json, Value};
use std::io::{BufRead, BufReader, Read, Write};
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{sync_channel, RecvTimeoutError};
use std::thread;
use std::time::{Duration, Instant};
use tauri::{ipc::Channel, AppHandle, Manager};

static RUNNING: AtomicBool = AtomicBool::new(false);

const MAX_OBJECTIVE_CHARS: usize = 4000;
const MAX_EVENT_LINE_BYTES: usize = 256 * 1024;
const MAX_WORKER_OUTPUT_BYTES: usize = 2 * 1024 * 1024;
const WORKER_TIMEOUT: Duration = Duration::from_secs(205);

struct RunGuard;

impl Drop for RunGuard {
    fn drop(&mut self) {
        RUNNING.store(false, Ordering::Release);
    }
}


fn terminate_worker_tree(child: &mut Child) {
    #[cfg(windows)]
    {
        if let Some(system_root) = std::env::var_os("SystemRoot") {
            let pid = child.id().to_string();
            let taskkill = PathBuf::from(&system_root)
                .join("System32")
                .join("taskkill.exe");
            let mut killer = Command::new(taskkill);
            killer
                .args(["/PID", pid.as_str(), "/T", "/F"])
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .env_clear()
                .env("SystemRoot", system_root);
            #[cfg(windows)]
            {
                use std::os::windows::process::CommandExt;
                killer.creation_flags(0x08000000);
            }
            let _ = killer.status();
        }
    }
    let _ = child.kill();
}

fn run_worker(
    app: AppHandle,
    input: Value,
    on_event: Channel<Value>,
) -> Result<(), String> {
    let (node, script, opencode) = if cfg!(debug_assertions) {
        let root = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("..");
        (
            PathBuf::from("node"),
            root.join("scripts").join("worker.mjs"),
            root.join("node_modules/opencode-ai/bin/opencode.exe"),
        )
    } else {
        let resource = app.path().resource_dir().map_err(|error| error.to_string())?;
        let runtime = resource.join("runtime");
        (
            runtime.join("node.exe"),
            runtime.join("scripts").join("worker.mjs"),
            runtime.join("opencode.exe"),
        )
    };

    let mut command = Command::new(node);
    command
        .arg(script)
        .arg(opencode)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .env_clear();

    if let Some(path) = std::env::var_os("PATH") {
        command.env("PATH", path);
    }
    for key in ["SystemRoot", "WINDIR", "TEMP", "TMP", "USERPROFILE", "LOCALAPPDATA", "APPDATA"] {
        if let Some(value) = std::env::var_os(key) {
            command.env(key, value);
        }
    }

    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x08000000);
    }

    let mut child = command.spawn().map_err(|error| error.to_string())?;
    let write_result = (|| {
        let mut stdin = child.stdin.take().ok_or("Worker input unavailable.")?;
        writeln!(stdin, "{input}").map_err(|error| error.to_string())?;
        drop(stdin);
        Ok::<(), String>(())
    })();
    if let Err(error) = write_result {
        terminate_worker_tree(&mut child);
        let _ = child.wait();
        return Err(error);
    }

    let stdout = child.stdout.take().ok_or("Worker output unavailable.")?;
    let (sender, receiver) = sync_channel::<Result<String, String>>(16);
    let reader = thread::spawn(move || {
        let mut stream = BufReader::new(stdout).take((MAX_WORKER_OUTPUT_BYTES + 1) as u64);
        let mut total_bytes = 0usize;
        loop {
            let mut line = Vec::new();
            match stream.read_until(b'\n', &mut line) {
                Ok(0) => break,
                Ok(read) => {
                    total_bytes += read;
                    if total_bytes > MAX_WORKER_OUTPUT_BYTES {
                        let _ = sender.send(Err("Worker output exceeded the 2 MiB limit.".into()));
                        break;
                    }
                    if line.len() > MAX_EVENT_LINE_BYTES {
                        let _ = sender.send(Err("Worker event exceeded the 256 KiB limit.".into()));
                        break;
                    }
                    let decoded = match String::from_utf8(line) {
                        Ok(value) => value,
                        Err(_) => {
                            let _ = sender.send(Err("Worker emitted invalid UTF-8.".into()));
                            break;
                        }
                    };
                    if sender.send(Ok(decoded)).is_err() {
                        break;
                    }
                }
                Err(error) => {
                    let _ = sender.send(Err(error.to_string()));
                    break;
                }
            }
        }
    });

    let deadline = Instant::now() + WORKER_TIMEOUT;
    let mut completed = false;
    let mut worker_error: Option<String> = None;

    loop {
        if Instant::now() >= deadline {
            worker_error = Some("The planning worker exceeded its 205-second deadline.".into());
            break;
        }

        match receiver.recv_timeout(Duration::from_millis(100)) {
            Ok(Ok(line)) => {
                let event: Value = match serde_json::from_str(&line) {
                    Ok(value) => value,
                    Err(error) => {
                        worker_error = Some(error.to_string());
                        break;
                    }
                };
                if event["type"] == "result" {
                    completed = true;
                }
                if let Err(error) = on_event.send(event) {
                    worker_error = Some(error.to_string());
                    break;
                }
            }
            Ok(Err(error)) => {
                worker_error = Some(error);
                break;
            }
            Err(RecvTimeoutError::Timeout) => continue,
            Err(RecvTimeoutError::Disconnected) => break,
        }
    }

    if worker_error.is_some() {
        terminate_worker_tree(&mut child);
    }
    let status = child.wait().map_err(|error| error.to_string())?;
    let _ = reader.join();

    if let Some(error) = worker_error {
        return Err(error);
    }
    if status.success() && completed {
        Ok(())
    } else {
        Err("The planning worker did not complete successfully.".into())
    }
}

#[tauri::command]
async fn plan_mission(
    app: AppHandle,
    objective: String,
    language: String,
    model_id: String,
    on_event: Channel<Value>,
) -> Result<(), String> {
    let objective = objective.trim().to_owned();
    if objective.is_empty() || objective.chars().count() > MAX_OBJECTIVE_CHARS {
        return Err("Enter an objective of 1–4000 characters.".into());
    }
    if language != "fa" && language != "en" {
        return Err("Unsupported language.".into());
    }
    if model_id != "qwen3:0.6b" && model_id != "qwen3:4b" {
        return Err("Model denied by the local free-only allowlist.".into());
    }

    if RUNNING.swap(true, Ordering::AcqRel) {
        return Err("A planning session is already running.".into());
    }

    let guard = RunGuard;
    tauri::async_runtime::spawn_blocking(move || {
        let _guard = guard;
        run_worker(
            app,
            json!({ "objective": objective, "language": language, "modelID": model_id }),
            on_event,
        )
    })
    .await
    .map_err(|error| error.to_string())?
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![plan_mission])
        .run(tauri::generate_context!())
        .expect("AION desktop initialization failed");
}
