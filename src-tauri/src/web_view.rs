use std::sync::Mutex;
use tauri::webview::WebviewBuilder;
use tauri::{AppHandle, LogicalPosition, LogicalSize, Manager, Rect, State, Url, WebviewUrl, Window};

const CHILD_LABEL: &str = "webapp-view";

pub struct WebViewState {
    current: Mutex<Option<(String, String)>>,
}

impl WebViewState {
    pub fn new() -> Self {
        Self {
            current: Mutex::new(None),
        }
    }
}

fn make_rect(x: f64, y: f64, width: f64, height: f64) -> Rect {
    Rect {
        position: LogicalPosition::new(x.max(0.0), y.max(0.0)).into(),
        size: LogicalSize::new(width.max(1.0), height.max(1.0)).into(),
    }
}

#[tauri::command]
pub async fn web_webview_open(
    app: AppHandle,
    window: Window,
    state: State<'_, WebViewState>,
    app_id: String,
    url: String,
    x: f64,
    y: f64,
    width: f64,
    height: f64,
    visible: bool,
) -> Result<(), String> {
    let parsed = Url::parse(url.trim())
        .map_err(|_| "Ongeldige URL voor web-app.".to_string())?;
    let bounds = make_rect(x, y, width, height);

    if let Some(wv) = app.get_webview(CHILD_LABEL) {
        let _ = wv.set_bounds(bounds);
        let should_navigate = {
            let mut cur = state.current.lock().map_err(|e| e.to_string())?;
            let changed = cur.as_ref() != Some(&(app_id.clone(), url.clone()));
            if changed {
                *cur = Some((app_id, url));
            }
            changed
        };
        if should_navigate {
            wv.navigate(parsed).map_err(|e| e.to_string())?;
        }
        if visible {
            let _ = wv.show();
        } else {
            let _ = wv.hide();
        }
        return Ok(());
    }

    let builder = WebviewBuilder::new(CHILD_LABEL, WebviewUrl::External(parsed));
    let wv = window
        .add_child(
            builder,
            LogicalPosition::new(x.max(0.0), y.max(0.0)),
            LogicalSize::new(width.max(1.0), height.max(1.0)),
        )
        .map_err(|e| format!("Kan web-app weergave niet openen: {}", e))?;

    if !visible {
        let _ = wv.hide();
    }

    if let Ok(mut cur) = state.current.lock() {
        *cur = Some((app_id, url));
    }

    Ok(())
}

#[tauri::command]
pub async fn web_webview_set_bounds(
    app: AppHandle,
    x: f64,
    y: f64,
    width: f64,
    height: f64,
) -> Result<(), String> {
    if let Some(wv) = app.get_webview(CHILD_LABEL) {
        wv.set_bounds(make_rect(x, y, width, height))
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
pub async fn web_webview_set_visible(app: AppHandle, visible: bool) -> Result<(), String> {
    if let Some(wv) = app.get_webview(CHILD_LABEL) {
        if visible {
            wv.show().map_err(|e| e.to_string())?;
        } else {
            wv.hide().map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}

#[tauri::command]
pub async fn web_webview_reload(app: AppHandle) -> Result<(), String> {
    if let Some(wv) = app.get_webview(CHILD_LABEL) {
        wv.reload().map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
pub async fn web_webview_back(app: AppHandle) -> Result<(), String> {
    if let Some(wv) = app.get_webview(CHILD_LABEL) {
        wv.eval("window.history.back()").map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
pub async fn web_webview_reset(
    app: AppHandle,
    state: State<'_, WebViewState>,
) -> Result<(), String> {
    if let Some(wv) = app.get_webview(CHILD_LABEL) {
        let _ = wv.hide();
        if let Ok(blank) = Url::parse("about:blank") {
            let _ = wv.navigate(blank);
        }
    }
    if let Ok(mut cur) = state.current.lock() {
        *cur = None;
    }
    Ok(())
}
