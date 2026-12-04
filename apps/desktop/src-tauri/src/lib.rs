use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};
use url::Url;

// This is the exact editor URL returned by the AION workspace metadata.
// Opening the editor directly lets the owner sign in to Zite and edit the real AION app.
const AION_EDITOR_URL: &str =
    "https://app.zite.com/workspace/1a4fa5f9bb21d424/wlqamumr68/edit";

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let url = Url::parse(AION_EDITOR_URL)?;
            let builder = WebviewWindowBuilder::new(
                app,
                "main",
                WebviewUrl::External(url),
            )
            .title("AION")
            .inner_size(1440.0, 900.0)
            .min_inner_size(1000.0, 700.0)
            .resizable(true)
            .center();

            // Explicitly apply the bundled AION icon to the only window so the
            // Windows taskbar and title bar use the correct application icon.
            let builder = if let Some(icon) = app.default_window_icon() {
                builder.icon(icon.clone())?
            } else {
                builder
            };

            builder.build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running AION Desktop");
}
