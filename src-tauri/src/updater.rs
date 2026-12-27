use serde::Serialize;
#[cfg(desktop)]
use std::sync::Mutex;
#[cfg(desktop)]
use std::time::Duration;
use tauri::{AppHandle, State};
#[cfg(desktop)]
use tauri::{Emitter, Url};
#[cfg(desktop)]
use tauri_plugin_updater::{Update, UpdaterExt};

#[cfg(desktop)]
const GITHUB_RELEASES_API: &str =
    "https://api.github.com/repos/RenevDev/View/releases?per_page=10";
#[cfg(desktop)]
const FALLBACK_LATEST_JSON: &str =
    "https://github.com/RenevDev/View/releases/latest/download/latest.json";

#[cfg(desktop)]
pub struct PendingUpdate(Mutex<Option<Update>>);

#[cfg(not(desktop))]
pub struct PendingUpdate;

impl PendingUpdate {
    pub fn new() -> Self {
        #[cfg(desktop)]
        {
            Self(Mutex::new(None))
        }
        #[cfg(not(desktop))]
        {
            Self
        }
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GithubUpdateInfo {
    available: bool,
    current_version: String,
    version: Option<String>,
    notes: Option<String>,
    date: Option<String>,
    prerelease: bool,
    release_url: Option<String>,
}

#[cfg(desktop)]
async fn resolve_github_latest_json() -> Result<Option<(Url, bool, Option<String>)>, String> {
    let client = reqwest::Client::builder()
        .connect_timeout(Duration::from_secs(8))
        .timeout(Duration::from_secs(10))
        .build()
        .map_err(|e| format!("Kan HTTP-client niet aanmaken: {}", e))?;

    let resp = client
        .get(GITHUB_RELEASES_API)
        .header("User-Agent", "Renev-View")
        .header("Accept", "application/vnd.github+json")
        .send()
        .await
        .map_err(|e| format!("Kan GitHub Releases niet bereiken: {}", e))?;

    if !resp.status().is_success() {
        return Err(format!("GitHub API gaf status {} terug.", resp.status()));
    }

    let body = resp
        .text()
        .await
        .map_err(|e| format!("Kan antwoord van GitHub niet lezen: {}", e))?;
    let releases: serde_json::Value = serde_json::from_str(&body)
        .map_err(|e| format!("Ongeldig GitHub Releases JSON: {}", e))?;

    let Some(list) = releases.as_array() else {
        return Err("Onverwacht antwoordformaat van GitHub Releases.".to_string());
    };

    for release in list {
        if release.get("draft").and_then(|v| v.as_bool()).unwrap_or(false) {
            continue;
        }
        let prerelease = release
            .get("prerelease")
            .and_then(|v| v.as_bool())
            .unwrap_or(false);
        let html_url = release
            .get("html_url")
            .and_then(|v| v.as_str())
            .map(|s| s.to_string());

        let Some(assets) = release.get("assets").and_then(|v| v.as_array()) else {
            continue;
        };

        for asset in assets {
            if asset.get("name").and_then(|v| v.as_str()) == Some("latest.json") {
                if let Some(dl_url) = asset.get("browser_download_url").and_then(|v| v.as_str()) {
                    if let Ok(parsed) = Url::parse(dl_url) {
                        return Ok(Some((parsed, prerelease, html_url)));
                    }
                }
            }
        }
    }

    Ok(None)
}

#[tauri::command]
pub fn get_app_version(app: AppHandle) -> String {
    app.package_info().version.to_string()
}

#[cfg(desktop)]
#[tauri::command]
pub async fn check_github_update(
    app: AppHandle,
    pending: State<'_, PendingUpdate>,
) -> Result<GithubUpdateInfo, String> {
    let current_version = app.package_info().version.to_string();
    let fallback_url = Url::parse(FALLBACK_LATEST_JSON)
        .map_err(|e| format!("Ongeldige fallback update-URL: {}", e))?;

    let (endpoints, prerelease, release_url) = match resolve_github_latest_json().await {
        Ok(Some((url, is_pre, html_url))) => (vec![url, fallback_url], is_pre, html_url),
        Ok(None) => {
            if let Ok(mut guard) = pending.0.lock() {
                *guard = None;
            }
            return Ok(GithubUpdateInfo {
                available: false,
                current_version,
                version: None,
                notes: None,
                date: None,
                prerelease: false,
                release_url: None,
            });
        }
        Err(_) => (vec![fallback_url], false, None),
    };

    let update = app
        .updater_builder()
        .endpoints(endpoints)
        .map_err(|e| format!("Kan update-endpoint niet instellen: {}", e))?
        .build()
        .map_err(|e| format!("Kan updater niet initialiseren: {}", e))?
        .check()
        .await
        .map_err(|e| format!("Controleren op updates mislukt: {}", e))?;

    if let Some(update) = update {
        let version = update.version.clone();
        let notes = update.body.clone();
        let date = update.date.map(|d| d.to_string());
        if let Ok(mut guard) = pending.0.lock() {
            *guard = Some(update);
        }
        Ok(GithubUpdateInfo {
            available: true,
            current_version,
            version: Some(version),
            notes,
            date,
            prerelease,
            release_url,
        })
    } else {
        if let Ok(mut guard) = pending.0.lock() {
            *guard = None;
        }
        Ok(GithubUpdateInfo {
            available: false,
            current_version,
            version: None,
            notes: None,
            date: None,
            prerelease,
            release_url,
        })
    }
}

#[cfg(not(desktop))]
#[tauri::command]
pub async fn check_github_update(
    app: AppHandle,
    _pending: State<'_, PendingUpdate>,
) -> Result<GithubUpdateInfo, String> {
    Ok(GithubUpdateInfo {
        available: false,
        current_version: app.package_info().version.to_string(),
        version: None,
        notes: None,
        date: None,
        prerelease: false,
        release_url: None,
    })
}

#[cfg(desktop)]
#[tauri::command]
pub async fn install_github_update(
    app: AppHandle,
    pending: State<'_, PendingUpdate>,
) -> Result<(), String> {
    let update = {
        let mut guard = pending
            .0
            .lock()
            .map_err(|_| "Kan update-status niet vergrendelen.".to_string())?;
        guard.take()
    };

    let Some(update) = update else {
        return Err(
            "Geen beschikbare update gevonden. Controleer eerst opnieuw op updates.".to_string(),
        );
    };

    let _ = app.emit(
        "updater-progress",
        serde_json::json!({
            "phase": "starting",
            "percent": 0
        }),
    );

    let app_for_chunk = app.clone();
    let app_for_finish = app.clone();
    let mut downloaded: u64 = 0;

    update
        .download_and_install(
            move |chunk_length, content_length| {
                downloaded = downloaded.saturating_add(chunk_length as u64);
                let percent = content_length
                    .filter(|&total| total > 0)
                    .map(|total| ((downloaded.saturating_mul(100)) / total).min(100) as u8);
                let _ = app_for_chunk.emit(
                    "updater-progress",
                    serde_json::json!({
                        "phase": "downloading",
                        "downloaded": downloaded,
                        "total": content_length,
                        "percent": percent
                    }),
                );
            },
            move || {
                let _ = app_for_finish.emit(
                    "updater-progress",
                    serde_json::json!({
                        "phase": "installing",
                        "percent": 100
                    }),
                );
            },
        )
        .await
        .map_err(|e| format!("Installeren van update mislukt: {}", e))?;

    #[cfg(not(target_os = "windows"))]
    app.restart();

    #[cfg(target_os = "windows")]
    Ok(())
}

#[cfg(not(desktop))]
#[tauri::command]
pub async fn install_github_update(
    _app: AppHandle,
    _pending: State<'_, PendingUpdate>,
) -> Result<(), String> {
    Err("Automatisch updaten wordt alleen op desktop ondersteund.".to_string())
}
