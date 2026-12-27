mod ha_proxy;
mod updater;
mod web_view;

use tauri::{Manager, Window};

#[tauri::command]
async fn window_action(window: Window, action: String) -> Result<(), String> {
    match action.as_str() {
        "close" => window.close().map_err(|e| e.to_string()),
        "minimize" => window.minimize().map_err(|e| e.to_string()),
        "maximize" => {
            if window.is_maximized().unwrap_or(false) {
                window.unmaximize().map_err(|e| e.to_string())
            } else {
                window.maximize().map_err(|e| e.to_string())
            }
        }
        "fullscreen" => {
            let is_fs = window.is_fullscreen().unwrap_or(false);
            window.set_fullscreen(!is_fs).map_err(|e| e.to_string())
        }
        "drag" => window.start_dragging().map_err(|e| e.to_string()),
        _ => Ok(()),
    }
}

#[tauri::command]
async fn set_display_power(_on: bool) -> Result<(), String> {
    // No-op fallback op desktop/Windows; voorkomt foutmeldingen in de frontend.
    Ok(())
}

#[tauri::command]
async fn save_remote_bundle(_js: String, _css: String, _build_id: String) -> Result<(), String> {
    Ok(())
}

#[tauri::command]
async fn get_system_stats() -> Result<String, String> {
    Ok("{}".to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            #[cfg(desktop)]
            {
                app.handle()
                    .plugin(tauri_plugin_updater::Builder::new().build())?;
            }
            app.manage(updater::PendingUpdate::new());
            Ok(())
        })
        .manage(ha_proxy::HaProxyState::new())
        .manage(web_view::WebViewState::new())
        .invoke_handler(tauri::generate_handler![
            window_action,
            set_display_power,
            save_remote_bundle,
            get_system_stats,
            updater::get_app_version,
            updater::check_github_update,
            updater::install_github_update,
            ha_proxy::ha_start_proxy,
            ha_proxy::ha_test_connection,
            ha_proxy::ha_fetch_rooms,
            ha_proxy::ha_call_service,
            ha_proxy::web_start_proxy,
            web_view::web_webview_open,
            web_view::web_webview_set_bounds,
            web_view::web_webview_set_visible,
            web_view::web_webview_reload,
            web_view::web_webview_back,
            web_view::web_webview_reset
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
