import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { BottomSheet, SettingsSection, SettingsRow } from "./ui";
import { isTauriEnv } from "./offline";
import { SHEET_INPUT_STYLE, StoreAppIcon, WebAppFormSheet, normalizeWebUrl } from "./StoreApp";

export function CustomWebApp({
  app,
  isCatalogApp = false,
  obscured = false,
  topToolbarVisible = false,
  reloadNonce = 0,
  settingsOpen = false,
  onCloseSettings,
  onUpdateApp,
  onDeleteApp,
}) {
  const hostRef = useRef(null);
  const obscuredRef = useRef(obscured);
  obscuredRef.current = obscured;
  const mountedReloadRef = useRef(reloadNonce);

  const [urlInput, setUrlInput] = useState(app?.url || "");
  const [formError, setFormError] = useState("");
  const isTauri = isTauriEnv();
  const cleanUrl = normalizeWebUrl(app?.url || "");

  useEffect(() => {
    if (settingsOpen && app) {
      setUrlInput(app.url || "");
      setFormError("");
    }
  }, [settingsOpen, app]);

  function getRectPayload() {
    const el = hostRef.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {
      x: Math.max(0, Math.round(r.left)),
      y: Math.max(0, Math.round(r.top)),
      width: Math.max(1, Math.round(r.width)),
      height: Math.max(1, Math.round(r.height)),
    };
  }

  // Open / navigeer native Child WebView2 zodra app of URL verandert
  useEffect(() => {
    if (!isTauri || !app?.id || !cleanUrl) return;
    let cancelled = false;
    const timer = requestAnimationFrame(() => {
      if (cancelled) return;
      const rect = getRectPayload();
      if (!rect) return;
      invoke("web_webview_open", {
        appId: app.id,
        url: cleanUrl,
        ...rect,
        visible: !obscuredRef.current,
      }).catch(() => {});
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(timer);
    };
  }, [isTauri, app?.id, cleanUrl]);

  // Houd positie & grootte gelijk met .content-box
  useEffect(() => {
    if (!isTauri) return;
    const el = hostRef.current;
    if (!el) return;
    const sync = () => {
      const rect = getRectPayload();
      if (!rect) return;
      invoke("web_webview_set_bounds", rect).catch(() => {});
    };
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(sync) : null;
    ro?.observe(el);
    window.addEventListener("resize", sync);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", sync);
    };
  }, [isTauri, app?.id]);

  // Volg vloeiend de top-toolbar animatie (0 <-> 32px + 10px)
  useEffect(() => {
    if (!isTauri) return;
    let rafId = null;
    const start = performance.now();
    const tick = (now) => {
      const rect = getRectPayload();
      if (rect) invoke("web_webview_set_bounds", rect).catch(() => {});
      if (now - start < 320) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [isTauri, topToolbarVisible]);

  // Verberg native WebView2 direct zodra een BottomSheet / menu erboven komt
  useEffect(() => {
    if (!isTauri) return;
    invoke("web_webview_set_visible", { visible: !obscured }).catch(() => {});
  }, [isTauri, obscured]);

  // Herlaad actieve pagina wanneer Vernieuwen wordt aangeklikt
  useEffect(() => {
    if (!isTauri) return;
    if (reloadNonce === mountedReloadRef.current) return;
    mountedReloadRef.current = reloadNonce;
    invoke("web_webview_reload").catch(() => {});
  }, [isTauri, reloadNonce]);

  // Verberg bij verlaten van de web-app
  useEffect(() => {
    if (!isTauri) return;
    return () => {
      invoke("web_webview_set_visible", { visible: false }).catch(() => {});
    };
  }, [isTauri]);

  if (!app) return null;

  function handleCatalogSave(e) {
    e.preventDefault();
    const nextUrl = normalizeWebUrl(urlInput);
    if (!nextUrl) {
      setFormError("Vul een geldige website-URL in.");
      return;
    }
    onUpdateApp?.(app.id, { url: nextUrl });
    onCloseSettings?.();
  }

  return (
    <div ref={hostRef} className="ha-app-shell">
      {isTauri ? (
        <div className="ha-setup-wrap">
          <div className="ha-loading-state">
            <span className="store-m3-icon">
              <StoreAppIcon app={app} />
            </span>
            <p>{obscured ? app.name : `${app.name} laden...`}</p>
          </div>
        </div>
      ) : cleanUrl ? (
        <iframe
          key={`${cleanUrl}-${reloadNonce}`}
          src={cleanUrl}
          title={app.name}
          className="ha-iframe"
          allow="clipboard-read; clipboard-write; fullscreen; microphone; camera; autoplay"
        />
      ) : (
        <div className="ha-setup-wrap">
          <div className="ha-empty-state">
            <span className="store-m3-icon">
              <StoreAppIcon app={app} />
            </span>
            <h2>{app.name}</h2>
            <p>Ongeldige URL ingesteld.</p>
          </div>
        </div>
      )}

      {isCatalogApp ? (
        <BottomSheet
          open={settingsOpen}
          onClose={onCloseSettings}
          title={app.name}
          maxWidth={560}
        >
          <form className="m3-settings-list" onSubmit={handleCatalogSave}>
            <SettingsSection title="Web-app">
              <SettingsRow title="Website URL" stacked>
                <input
                  type="text"
                  style={SHEET_INPUT_STYLE}
                  placeholder="https://..."
                  value={urlInput}
                  onChange={(e) => {
                    setUrlInput(e.target.value);
                    setFormError("");
                  }}
                  autoComplete="off"
                  spellCheck={false}
                />
              </SettingsRow>
            </SettingsSection>

            {formError && (
              <div className="store-error-row" role="alert">
                <span className="material-symbols-rounded" aria-hidden="true">
                  error
                </span>
                <span>{formError}</span>
              </div>
            )}

            <div className="store-sheet-footer">
              <div className="store-sheet-footer-left">
                <button
                  type="submit"
                  className="m3-row-action-btn store-install-btn"
                >
                  Opslaan
                </button>
                <button
                  type="button"
                  className="m3-row-action-btn store-secondary-btn"
                  onClick={onCloseSettings}
                >
                  Annuleren
                </button>
              </div>
              <button
                type="button"
                className="m3-row-action-btn store-danger-btn"
                onClick={() => {
                  onCloseSettings?.();
                  onDeleteApp?.(app.id);
                }}
              >
                Verwijderen
              </button>
            </div>
          </form>
        </BottomSheet>
      ) : (
        <WebAppFormSheet
          open={settingsOpen}
          onClose={onCloseSettings}
          mode="edit"
          initialApp={app}
          onSave={(data) => onUpdateApp?.(app.id, data)}
          onDelete={onDeleteApp}
        />
      )}
    </div>
  );
}
