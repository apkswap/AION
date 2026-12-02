#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde_json::{json, Value};
use std::io::{BufRead, BufReader, Write};
use std::path::PathBuf;
use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{ipc::Channel, AppHandle, Manager};

static RUNNING: AtomicBool = AtomicBool::new(false);

struct RunGuard;

impl Drop for RunGuard {
    fn drop(&mut self) {
        RUNNING.store(false, Ordering::Release);
    }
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
        .env_remove("NODE_OPTIONS")
        .env_remove("NODE_PATH")
        .env_remove("LANGSMITH_TRACING")
        .env_remove("LANGCHAIN_TRACING_V2");
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x08000000);
    }

    let mut child = command.spawn().map_err(|error| error.to_string())?;
    let result = (|| {
        let mut stdin = child.stdin.take().ok_or("Worker input unavailable.")?;
        writeln!(stdin, "{input}").map_err(|error| error.to_string())?;
        drop(stdin);

        let stdout = child.stdout.take().ok_or("Worker output unavailable.")?;
        let mut completed = false;
        for line in BufReader::new(stdout).lines() {
            let line = line.map_err(|error| error.to_string())?;
            let event: Value = serde_json::from_str(&line).map_err(|error| error.to_string())?;
            if event["type"] == "result" {
                completed = true;
            }
            on_event.send(event).map_err(|error| error.to_string())?;
        }
        let status = child.wait().map_err(|error| error.to_string())?;
        if status.success() && completed {
            Ok(())
        } else {
            Err("The planning worker did not complete.".into())
        }
    })();
    if result.is_err() && matches!(child.try_wait(), Ok(None)) {
        let _ = child.kill();
        let _ = child.wait();
    }
    result
}

#[tauri::command]
async fn plan_mission(
    app: AppHandle,
    objective: String,
    language: String,
    model_id: String,
    on_event: Channel<Value>,
) -> Result<(), String> {
    if RUNNING.swap(true, Ordering::AcqRel) {
        return Err("A planning session is already running.".into());
    }
    let guard = RunGuard;
    tauri::async_runtime::spawn_blocking(move || {
        let _guard = guard;
        run_worker(app, json!({ "objective": objective, "language": language, "modelID": model_id }), on_event)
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
