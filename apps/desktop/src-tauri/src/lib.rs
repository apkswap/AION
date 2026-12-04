use std::{
    fs::{self, OpenOptions},
    io::{BufRead, BufReader},
    process::{Child, Command, Stdio},
    sync::{mpsc, Mutex},
    thread,
    time::Duration,
};
use tauri::{Manager, RunEvent};
use url::Url;

struct BackendProcess(Mutex<Option<Child>>);

fn resource_or_dev(app: &tauri::App, relative: &str) -> Result<std::path::PathBuf, String> {
    let packaged = app.path().resource_dir().map_err(|e| e.to_string())?.join(relative);
    if packaged.exists() {
        return Ok(packaged);
    }

    let development = std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("resources")
        .join(relative);
    if development.exists() {
        return Ok(development);
    }

    Err(format!("AION runtime resource is missing: {relative}"))
}

fn start_backend(app: &tauri::App) -> Result<Child, Box<dyn std::error::Error>> {
    let node_name = if cfg!(windows) { "node.exe" } else { "node" };
    let node = resource_or_dev(app, node_name)?;
    let server = resource_or_dev(app, "aion-server.mjs")?;
    let web = resource_or_dev(app, "web")?;

    let data_dir = app.path().app_data_dir()?;
    fs::create_dir_all(&data_dir)?;
    let log_file = OpenOptions::new()
        .create(true)
        .append(true)
        .open(data_dir.join("aion-server.log"))?;

    // Ask the OS for an unused loopback port, then hand it to the local Node server.
    let probe = std::net::TcpListener::bind(("127.0.0.1", 0))?;
    let port = probe.local_addr()?.port();
    drop(probe);

    let mut command = Command::new(node);
    command
        .arg(server)
        .current_dir(&data_dir)
        .env("AION_DATA_DIR", &data_dir)
        .env("AION_WEB_DIR", &web)
        .env("AION_PORT", port.to_string())
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::from(log_file));

    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x08000000);
    }

    let mut child = command.spawn()?;
    let stdout = child.stdout.take().ok_or("Could not read the AION server startup signal")?;
    let (sender, receiver) = mpsc::channel::<String>();

    thread::spawn(move || {
        let mut reader = BufReader::new(stdout);
        let mut line = String::new();
        if reader.read_line(&mut line).is_ok() {
            let _ = sender.send(line.trim().to_owned());
        }
        // Keep draining stdout so a future diagnostic line can never block the child process.
        loop {
            let mut discard = String::new();
            match reader.read_line(&mut discard) {
                Ok(0) | Err(_) => break,
                Ok(_) => {}
            }
        }
    });

    let ready = match receiver.recv_timeout(Duration::from_secs(20)) {
        Ok(value) => value,
        Err(error) => {
            let _ = child.kill();
            let _ = child.wait();
            return Err(format!("AION's local service did not start: {error}. See aion-server.log in the application data folder.").into());
        }
    };

    let expected = format!("AION_SERVER_READY http://127.0.0.1:{port}");
    if ready != expected {
        let _ = child.kill();
        let _ = child.wait();
        return Err(format!("AION returned an unexpected local service address: {ready}").into());
    }

    Ok(child)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut app = tauri::Builder::default()
        .setup(|app| {
            let child = start_backend(app)?;
            app.manage(BackendProcess(Mutex::new(Some(child))));

            let window = app
                .get_webview_window("main")
                .ok_or("AION's main window was not created")?;
            let port = std::env::var("AION_PORT").unwrap_or_else(|_| "18765".to_string());
            let url = Url::parse(&format!("http://127.0.0.1:{port}/"))?;
            window.navigate(url)?;
            window.set_focus()?;
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while starting AION Desktop");

    app.run(|handle, event| {
        if let RunEvent::Exit = event {
            if let Some(state) = handle.try_state::<BackendProcess>() {
                if let Ok(mut child) = state.0.lock() {
                    if let Some(process) = child.as_mut() {
                        let _ = process.kill();
                        let _ = process.wait();
                    }
                }
            }
        }
    });
}
