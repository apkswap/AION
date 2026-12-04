use std::{fs, path::PathBuf};
use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder};
use url::Url;

fn settings_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join("desktop-settings.json"))
}

fn validate_url(raw: &str) -> Result<Url, String> {
    let parsed = Url::parse(raw.trim()).map_err(|_| "آدرس فضای کاری معتبر نیست.".to_string())?;
    if parsed.scheme() != "https"
        || parsed.host_str().is_none()
        || !parsed.username().is_empty()
        || parsed.password().is_some()
    {
        return Err(
            "برای امنیت، فقط نشانی کامل HTTPS بدون نام کاربری یا رمز پذیرفته می‌شود.".into(),
        );
    }
    if parsed.query().is_some() || parsed.fragment().is_some() {
        return Err("نشانی نباید شامل query یا fragment باشد.".into());
    }
    Ok(parsed)
}

#[tauri::command]
fn get_server_url(app: AppHandle) -> Result<Option<String>, String> {
    let path = settings_path(&app)?;
    if !path.exists() {
        return Ok(None);
    }
    let raw = fs::read_to_string(path).map_err(|e| e.to_string())?;
    let value: serde_json::Value =
        serde_json::from_str(&raw).map_err(|e| e.to_string())?;
    Ok(value
        .get("serverUrl")
        .and_then(|v| v.as_str())
        .map(str::to_owned))
}

#[tauri::command]
fn save_server_url(app: AppHandle, url: String) -> Result<(), String> {
    let parsed = validate_url(&url)?;
    let path = settings_path(&app)?;
    let data = serde_json::json!({ "serverUrl": parsed.as_str() });
    fs::write(
        path,
        serde_json::to_vec_pretty(&data).map_err(|e| e.to_string())?,
    )
    .map_err(|e| e.to_string())
}

#[tauri::command]
fn open_aion(app: AppHandle) -> Result<(), String> {
    let raw = get_server_url(app.clone())?
        .ok_or_else(|| "ابتدا نشانی فضای کاری AION را ذخیره کن.".to_string())?;
    let url = validate_url(&raw)?;

    if let Some(window) = app.get_webview_window("aion") {
        // Apply a changed workspace URL instead of silently focusing the old one.
        window.navigate(url).map_err(|e| e.to_string())?;
        window.set_focus().map_err(|e| e.to_string())?;
        return Ok(());
    }

    // The AION workspace runs in a second native window. Set its icon explicitly:
    // otherwise Windows can show a generic/blank taskbar icon after the launcher
    // window is closed.
    let builder = WebviewWindowBuilder::new(&app, "aion", WebviewUrl::External(url));
    let builder = if let Some(icon) = app.default_window_icon() {
        builder.icon(icon.clone()).map_err(|e| e.to_string())?
    } else {
        builder
    };

    builder
        .title("AION")
        .inner_size(1440.0, 900.0)
        .min_inner_size(960.0, 640.0)
        .resizable(true)
        .build()
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            get_server_url,
            save_server_url,
            open_aion
        ])
        .run(tauri::generate_context!())
        .expect("error while running AION Desktop");
}

#[cfg(test)]
mod tests {
    use super::validate_url;

    #[test]
    fn accepts_https_workspace_urls() {
        let parsed = validate_url("  https://workspace.example/aion  ")
            .expect("a valid HTTPS workspace URL should be accepted");
        assert_eq!(parsed.as_str(), "https://workspace.example/aion");
    }

    #[test]
    fn rejects_non_https_urls() {
        assert!(validate_url("http://workspace.example").is_err());
    }

    #[test]
    fn rejects_embedded_credentials() {
        assert!(validate_url("https://user:secret@workspace.example").is_err());
    }

    #[test]
    fn rejects_query_and_fragment() {
        assert!(validate_url("https://workspace.example/?token=secret").is_err());
        assert!(validate_url("https://workspace.example/#session").is_err());
    }
}
