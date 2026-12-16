import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import BootSplash from "./BootSplash";
import {
  APP_VERSION,
  isTauriEnv,
  getOfflineState,
  checkForOnlineUpdate,
  downloadOfflineBundle,
} from "./offline";

const PERF_STORAGE_KEY = "wachtwijs_perf_v1";

export const DEFAULT_PERF_SETTINGS = {
  reduceAnimations: false,
  lowEffects: false,
  skipBootAnimation: false,
  disableSlideTransitions: false,
};

export function loadPerfSettings() {
  try {
    const raw = localStorage.getItem(PERF_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PERF_SETTINGS };
    return { ...DEFAULT_PERF_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_PERF_SETTINGS };
  }
}

export function savePerfSettings(next) {
  try {
    localStorage.setItem(PERF_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // negeer opslagfouten
  }
}

const SCHEDULE_STORAGE_KEY = "wachtwijs_display_schedule_v1";

export const DEFAULT_DISPLAY_SCHEDULE = {
  enabled: false,
  onTime: "08:00",
  offTime: "18:00",
  days: [1, 2, 3, 4, 5],
};

export function loadDisplaySchedule() {
  try {
    const raw = localStorage.getItem(SCHEDULE_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_DISPLAY_SCHEDULE };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_DISPLAY_SCHEDULE,
      ...parsed,
      days: Array.isArray(parsed?.days) ? parsed.days : DEFAULT_DISPLAY_SCHEDULE.days,
    };
  } catch {
    return { ...DEFAULT_DISPLAY_SCHEDULE };
  }
}

export function saveDisplaySchedule(next) {
  try {
    localStorage.setItem(SCHEDULE_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // negeer opslagfouten
  }
}

const FONT_OPTIONS = [
  {
    id: "sans",
    title: "Google Sans Flex",
    description: "Modern en strak schreefloos lettertype voor de hele applicatie.",
    sampleFont: "var(--font-sans)",
  },
  {
    id: "dm-sans",
    title: "DM Sans",
    description: "Helder geometrisch schreefloos lettertype voor de hele applicatie.",
    sampleFont: "var(--font-dm-sans)",
  },
];

export function SettingsSidebar({
  activeTab,
  onSelectTab,
}) {
  return (
    <nav className="settings-sidebar m3-sidebar">
      <div className="m3-sidebar-group">
        <button
          type="button"
          className={`m3-sidebar-card ${activeTab === "presentation" ? "active" : ""}`}
          onClick={() => onSelectTab("presentation")}
        >
          <span className="m3-sidebar-icon badge-green" aria-hidden="true">
            <span className="material-symbols-rounded">tune</span>
          </span>
          <span className="m3-sidebar-text">
            <span className="m3-sidebar-title">Presentatie</span>
            <span className="m3-sidebar-subtitle">Standaardduur &amp; tijd</span>
          </span>
        </button>

        <button
          type="button"
          className={`m3-sidebar-card ${activeTab === "thema" || activeTab === "fonts" ? "active" : ""}`}
          onClick={() => onSelectTab("thema")}
        >
          <span className="m3-sidebar-icon badge-green" aria-hidden="true">
            <span className="material-symbols-rounded">palette</span>
          </span>
          <span className="m3-sidebar-text">
            <span className="m3-sidebar-title">Thema</span>
            <span className="m3-sidebar-subtitle">Kleuren &amp; lettertypes</span>
          </span>
        </button>

        <button
          type="button"
          className={`m3-sidebar-card ${activeTab === "weer" ? "active" : ""}`}
          onClick={() => onSelectTab("weer")}
        >
          <span className="m3-sidebar-icon badge-green" aria-hidden="true">
            <span className="material-symbols-rounded">partly_cloudy_day</span>
          </span>
          <span className="m3-sidebar-text">
            <span className="m3-sidebar-title">Weer</span>
            <span className="m3-sidebar-subtitle">Locatie &amp; eenheid</span>
          </span>
        </button>

        <button
          type="button"
          className={`m3-sidebar-card ${activeTab === "optimalisatie" ? "active" : ""}`}
          onClick={() => onSelectTab("optimalisatie")}
        >
          <span className="m3-sidebar-icon badge-green" aria-hidden="true">
            <span className="material-symbols-rounded">speed</span>
          </span>
          <span className="m3-sidebar-text">
            <span className="m3-sidebar-title">Optimalisatie</span>
            <span className="m3-sidebar-subtitle">Animaties &amp; Pi OS</span>
          </span>
        </button>

        {typeof window !== "undefined" && Boolean(window.__TAURI__) && (
          <>
        <button
          type="button"
          className={`m3-sidebar-card ${activeTab === "schedule" ? "active" : ""}`}
          onClick={() => onSelectTab("schedule")}
        >
          <span className="m3-sidebar-icon badge-blue" aria-hidden="true">
            <span className="material-symbols-rounded">schedule</span>
          </span>
          <span className="m3-sidebar-text">
            <span className="m3-sidebar-title">Schermschema</span>
            <span className="m3-sidebar-subtitle">Display automatisch aan/uit</span>
          </span>
        </button>

        <button
          type="button"
          className={`m3-sidebar-card ${activeTab === "monitor" ? "active" : ""}`}
          onClick={() => onSelectTab("monitor")}
        >
          <span className="m3-sidebar-icon badge-green" aria-hidden="true">
            <span className="material-symbols-rounded">monitoring</span>
          </span>
          <span className="m3-sidebar-text">
            <span className="m3-sidebar-title">Systeemmonitor</span>
            <span className="m3-sidebar-subtitle">CPU, geheugen &amp; temperatuur</span>
          </span>
        </button>
          </>
        )}

        <button
          type="button"
          className={`m3-sidebar-card ${activeTab === "domein" ? "active" : ""}`}
          onClick={() => onSelectTab("domein")}
        >
          <span className="m3-sidebar-icon badge-blue" aria-hidden="true">
            <span className="material-symbols-rounded">language</span>
          </span>
          <span className="m3-sidebar-text">
            <span className="m3-sidebar-title">Domein</span>
            <span className="m3-sidebar-subtitle">Editor, Player &amp; QR</span>
          </span>
        </button>

        <button
          type="button"
          className={`m3-sidebar-card ${activeTab === "over" ? "active" : ""}`}
          onClick={() => onSelectTab("over")}
        >
          <span className="m3-sidebar-icon badge-gray" aria-hidden="true">
            <span className="material-symbols-rounded">info</span>
          </span>
          <span className="m3-sidebar-text">
            <span className="m3-sidebar-title">Over Wachtwijs</span>
            <span className="m3-sidebar-subtitle">v1.0.0</span>
          </span>
        </button>
      </div>
    </nav>
  );
}

export function SettingsContent({
  activeTab,
  fontMode,
  onChangeFontMode,
  perfSettings = DEFAULT_PERF_SETTINGS,
  onChangePerfSettings,
  themeColors = { bg: "#f4f3ee", text: "#181816", accent: "#2563eb" },
  onChangeThemeColor,
  onResetThemeColors,
  weatherCity = "Amsterdam",
  onChangeWeatherCity,
  weatherCountry = "Nederland",
  onChangeWeatherCountry,
  weatherUseFahrenheit = false,
  onToggleWeatherFahrenheit,
  displaySchedule = DEFAULT_DISPLAY_SCHEDULE,
  onChangeDisplaySchedule,
  intervalSeconds = 20,
  onChangeIntervalSeconds,
  disableSlideTimer = false,
  onToggleDisableSlideTimer,
  configuredEditorDomain = "",
  configuredPlayerDomain = "",
  configuredQrDomain = "",
  onSaveDomains,
}) {
  const [sysStats, setSysStats] = useState(null);
  const [domEditor, setDomEditor] = useState(configuredEditorDomain);
  const [domPlayer, setDomPlayer] = useState(configuredPlayerDomain);
  const [domQr, setDomQr] = useState(configuredQrDomain);
  const [domBusy, setDomBusy] = useState(false);
  const [domStatus, setDomStatus] = useState("");

  useEffect(() => {
    setDomEditor(configuredEditorDomain || "");
  }, [configuredEditorDomain]);

  useEffect(() => {
    setDomPlayer(configuredPlayerDomain || "");
  }, [configuredPlayerDomain]);

  useEffect(() => {
    setDomQr(configuredQrDomain || "");
  }, [configuredQrDomain]);

  useEffect(() => {
    if (activeTab !== "monitor") return;
    let cancelled = false;
    async function poll() {
      if (isTauriEnv()) {
        try {
          const raw = await invoke("get_system_stats");
          const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
          if (!cancelled) setSysStats(parsed);
          return;
        } catch {}
      }
      if (!cancelled) {
        setSysStats({
          cpuPercent: null,
          memUsedMb: null,
          memTotalMb: navigator.deviceMemory ? navigator.deviceMemory * 1024 : null,
          tempC: null,
          uptimeSec: null,
          platform: navigator.platform || "web",
          cores: navigator.hardwareConcurrency || null,
        });
      }
    }
    poll();
    const id = setInterval(poll, 2000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [activeTab]);
  const [offlineState, setOfflineState] = useState(() => getOfflineState());
  const [offlineStatus, setOfflineStatus] = useState("");
  const [offlineBusy, setOfflineBusy] = useState(false);
  const [isDownloadingUpdate, setIsDownloadingUpdate] = useState(false);
  const [updateFadingOut, setUpdateFadingOut] = useState(false);

  async function handleDownloadOffline() {
    if (offlineBusy) return;
    const startedAt = Date.now();
    setOfflineBusy(true);
    setIsDownloadingUpdate(true);
    setUpdateFadingOut(false);
    try {
      const saved = await downloadOfflineBundle((msg) => setOfflineStatus(msg));
      setOfflineState(saved);
      const elapsed = Date.now() - startedAt;
      if (elapsed < 6500) {
        await new Promise((resolve) => setTimeout(resolve, 6500 - elapsed));
      }
      setOfflineStatus("Update geïnstalleerd, opnieuw starten...");
      setUpdateFadingOut(true);
      await new Promise((resolve) => setTimeout(resolve, 750));
      if (!isTauriEnv()) {
        window.location.reload();
      }
    } catch (err) {
      setOfflineStatus(`Mislukt: ${err?.message || "Onbekende fout"}`);
    } finally {
      setOfflineBusy(false);
      setIsDownloadingUpdate(false);
      setUpdateFadingOut(false);
    }
  }

  async function handleFakeUpdate() {
    if (offlineBusy) return;
    setOfflineBusy(true);
    setIsDownloadingUpdate(true);
    setUpdateFadingOut(false);
    try {
      setOfflineStatus("Update voorbereiden...");
      await new Promise((resolve) => setTimeout(resolve, 2200));
      setOfflineStatus("Update downloaden...");
      await new Promise((resolve) => setTimeout(resolve, 2400));
      setOfflineStatus("Update installeren...");
      await new Promise((resolve) => setTimeout(resolve, 1900));
      setUpdateFadingOut(true);
      await new Promise((resolve) => setTimeout(resolve, 750));
      if (!isTauriEnv()) {
        window.location.reload();
      }
    } finally {
      setOfflineBusy(false);
      setIsDownloadingUpdate(false);
      setUpdateFadingOut(false);
    }
  }

  async function handleCheckUpdate() {
    if (offlineBusy) return;
    setOfflineBusy(true);
    setOfflineStatus("Controleren op updates...");
    const res = await checkForOnlineUpdate();
    if (!res.ok) {
      setOfflineStatus(`Offline of server niet bereikbaar (${res.error})`);
    } else if (res.hasUpdate) {
      setOfflineStatus(`Update beschikbaar (build ${res.remoteBuildId || res.remoteVersion})`);
    } else {
      setOfflineStatus(`Je gebruikt de nieuwste build (${res.remoteBuildId || res.remoteVersion})`);
    }
    setOfflineBusy(false);
  }

  return (
    <div className="settings-panel">
      {isDownloadingUpdate && (
        <BootSplash
          exiting={updateFadingOut}
          fadeToBlack
          statusLines={[offlineStatus || "Bezig met updaten..."]}
        />
      )}
      {activeTab === "presentation" && (
        <div className="editor-panel">
          <div className="editor-header">
            <h2>Presentatie</h2>
          </div>
          <div className="m3-settings-list">
            <div className="m3-section">
              <span className="m3-section-title">Dia-instellingen</span>
              <div className="m3-group">
                <div className="m3-row">
                  <div className="m3-row-text">
                    <span className="m3-row-title">Standaard duur per dia (seconden)</span>
                    <span className="m3-row-subtitle">
                      Wordt gebruikt voor nieuwe dia&apos;s en als fallback.
                    </span>
                  </div>
                  <input
                    type="number"
                    min={1}
                    max={300}
                    value={intervalSeconds}
                    onChange={(e) =>
                      onChangeIntervalSeconds?.(Math.max(1, Math.min(300, Number(e.target.value) || 20)))
                    }
                    style={{
                      width: 72,
                      padding: "6px 10px",
                      borderRadius: 10,
                      border: "1px solid rgba(128,128,128,0.28)",
                      background: "transparent",
                      textAlign: "center",
                      fontSize: 15,
                    }}
                  />
                </div>
                <div className="m3-row">
                  <div className="m3-row-text">
                    <span className="m3-row-title">Tijd uitschakelen</span>
                    <span className="m3-row-subtitle">
                      Dia&apos;s wisselen niet meer automatisch op tijd.
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(disableSlideTimer)}
                    className={`m3-switch ${disableSlideTimer ? "checked" : ""}`}
                    onClick={() => onToggleDisableSlideTimer?.()}
                  >
                    <span className="m3-switch-thumb" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {(activeTab === "fonts" || activeTab === "thema") && (
        <div className="editor-panel" style={{ minHeight: "auto", paddingBottom: 0 }}>
          <div className="editor-header">
            <h2>Thema</h2>
          </div>

          <div className="m3-settings-list">
            <div className="m3-section">
              <span className="m3-section-title">Lettertypes</span>
              <div className="m3-group">
                {FONT_OPTIONS.map((option) => {
                  const isSelected = fontMode === option.id;
                  return (
                    <div
                      key={option.id}
                      className="m3-row m3-row-interactive"
                      onClick={() => onChangeFontMode(option.id)}
                    >
                      <div className="m3-row-text">
                        <span
                          className="m3-row-title"
                          style={{ fontFamily: option.sampleFont }}
                        >
                          {option.title}
                        </span>
                        <span className="m3-row-subtitle">
                          {option.description}
                        </span>
                      </div>
                      <div className="m3-row-End">
                        <span
                          className={`m3-radio ${isSelected ? "checked" : ""}`}
                        >
                          {isSelected && (
                            <span
                              className="material-symbols-rounded"
                              aria-hidden="true"
                            >
                              check
                            </span>
                          )}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === "schedule" && (
        <div className="editor-panel">
          <div className="editor-header">
            <h2>Schermschema (Raspberry Pi)</h2>
          </div>
          <div className="m3-settings-list">
            <div className="m3-section">
              <span className="m3-section-title">Automatisch aan en uit</span>
              <div className="m3-group">
                <div className="m3-row">
                  <div className="m3-row-text">
                    <span className="m3-row-title">Schermschema inschakelen</span>
                    <span className="m3-row-subtitle">
                      Schakelt de HDMI-displayoutput automatisch aan en uit op ingestelde tijden.
                    </span>
                  </div>
                  <div className="m3-row-End">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={Boolean(displaySchedule.enabled)}
                      className={`m3-switch ${displaySchedule.enabled ? "on" : ""}`}
                      onClick={() => onChangeDisplaySchedule?.({ enabled: !displaySchedule.enabled })}
                    >
                      <span className="m3-switch-thumb" />
                    </button>
                  </div>
                </div>
                <div className="m3-row">
                  <div className="m3-row-text">
                    <span className="m3-row-title">Aan-tijd</span>
                    <span className="m3-row-subtitle">Tijd waarop het scherm aangaat</span>
                  </div>
                  <div className="m3-row-End">
                    <input
                      type="time"
                      className="inline-edit-dur-input"
                      style={{ width: 110 }}
                      value={displaySchedule.onTime || "08:00"}
                      onChange={(e) => onChangeDisplaySchedule?.({ onTime: e.target.value })}
                    />
                  </div>
                </div>
                <div className="m3-row">
                  <div className="m3-row-text">
                    <span className="m3-row-title">Uit-tijd</span>
                    <span className="m3-row-subtitle">Tijd waarop het scherm uitgaat</span>
                  </div>
                  <div className="m3-row-End">
                    <input
                      type="time"
                      className="inline-edit-dur-input"
                      style={{ width: 110 }}
                      value={displaySchedule.offTime || "18:00"}
                      onChange={(e) => onChangeDisplaySchedule?.({ offTime: e.target.value })}
                    />
                  </div>
                </div>
                <div className="m3-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 10 }}>
                  <span className="m3-row-title">Actieve dagen</span>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    {[
                      { d: 1, label: "Ma" },
                      { d: 2, label: "Di" },
                      { d: 3, label: "Wo" },
                      { d: 4, label: "Do" },
                      { d: 5, label: "Vr" },
                      { d: 6, label: "Za" },
                      { d: 7, label: "Zo" },
                    ].map((item) => {
                      const active = (displaySchedule.days || []).includes(item.d);
                      return (
                        <button
                          key={item.d}
                          type="button"
                          className={`m3-row-action-btn ${active ? "active" : ""}`}
                          style={active ? { background: "var(--accent, #2563eb)", color: "#fff" } : undefined}
                          onClick={() => {
                            const cur = displaySchedule.days || [];
                            const nextDays = active
                              ? cur.filter((x) => x !== item.d)
                              : [...cur, item.d].sort((a, b) => a - b);
                            onChangeDisplaySchedule?.({ days: nextDays });
                          }}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === "monitor" && (
        <div className="editor-panel">
          <div className="editor-header">
            <h2>Systeemmonitor</h2>
          </div>
          <div className="m3-settings-list">
            <div className="m3-section">
              <span className="m3-section-title">Live status</span>
              <div className="m3-group">
                <div className="m3-row">
                  <div className="m3-row-text">
                    <span className="m3-row-title">CPU-belasting</span>
                    <span className="m3-row-subtitle">
                      {sysStats?.cpuPercent != null
                        ? `${sysStats.cpuPercent}%`
                        : sysStats?.cores
                          ? `${sysStats.cores} CPU-cores (browser)`
                          : "Laden..."}
                    </span>
                  </div>
                </div>
                <div className="m3-row">
                  <div className="m3-row-text">
                    <span className="m3-row-title">Werkgeheugen (RAM)</span>
                    <span className="m3-row-subtitle">
                      {sysStats?.memUsedMb != null && sysStats?.memTotalMb != null
                        ? `${sysStats.memUsedMb} MB / ${sysStats.memTotalMb} MB gebruikt`
                        : sysStats?.memTotalMb
                          ? `${Math.round(sysStats.memTotalMb / 1024)} GB beschikbaar`
                          : "Alleen beschikbaar in desktop-app"}
                    </span>
                  </div>
                </div>
                <div className="m3-row">
                  <div className="m3-row-text">
                    <span className="m3-row-title">Temperatuur</span>
                    <span className="m3-row-subtitle">
                      {sysStats?.tempC != null ? `${sysStats.tempC} °C` : "Niet beschikbaar"}
                    </span>
                  </div>
                </div>
                <div className="m3-row">
                  <div className="m3-row-text">
                    <span className="m3-row-title">Uptime</span>
                    <span className="m3-row-subtitle">
                      {sysStats?.uptimeSec != null
                        ? `${Math.floor(sysStats.uptimeSec / 3600)}u ${Math.floor((sysStats.uptimeSec % 3600) / 60)}m`
                        : "Niet beschikbaar"}
                    </span>
                  </div>
                </div>
                <div className="m3-row">
                  <div className="m3-row-text">
                    <span className="m3-row-title">Platform</span>
                    <span className="m3-row-subtitle">{sysStats?.platform || "Onbekend"}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === "updates" && (
        <div className="editor-panel">
          <div className="editor-header">
            <h2>Updates</h2>
          </div>

          <div className="m3-settings-list">
            <div className="m3-section">
              <span className="m3-section-title">Offline &amp; Updates</span>
              <div className="m3-group">
                <div className="m3-row">
                  <div className="m3-row-text">
                    <span className="m3-row-title">
                      {offlineState.buildId
                        ? `Offline kopie: ${offlineState.buildId}`
                        : "Nog niet offline opgeslagen"}
                    </span>
                    <span className="m3-row-subtitle">
                      {offlineStatus ||
                        "Sla de app eenmalig lokaal op zodat hij ook zonder internet werkt."}
                    </span>
                  </div>
                </div>
                <div className="m3-row">
                  <div className="m3-row-text">
                    <span className="m3-row-title">Lokaal opslaan / updaten</span>
                  </div>
                  <div className="m3-row-End" style={{ display: "flex", gap: "8px" }}>
                    <button
                      type="button"
                      className="m3-row-action-btn"
                      disabled={offlineBusy}
                      onClick={handleCheckUpdate}
                    >
                      Controleren
                    </button>
                    <button
                      type="button"
                      className="m3-row-action-btn"
                      disabled={offlineBusy}
                      onClick={handleDownloadOffline}
                    >
                      {offlineState.buildId ? "Update downloaden" : "Offline opslaan"}
                    </button>
                    <button
                      type="button"
                      className="m3-row-action-btn"
                      disabled={offlineBusy}
                      onClick={handleFakeUpdate}
                    >
                      Test update
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {(activeTab === "thema" || activeTab === "fonts") && (
        <div className="editor-panel" style={{ minHeight: "auto", paddingTop: 0 }}>

          <div className="m3-settings-list">
            <div className="m3-section">
              <span className="m3-section-title">Kleuren</span>
              <div className="m3-group">
                <label className="m3-row" style={{ cursor: "pointer" }}>
                  <div className="m3-row-text">
                    <span className="m3-row-title">Achtergrondkleur</span>
                    <span className="m3-row-subtitle">{themeColors.bg}</span>
                  </div>
                  <input
                    type="color"
                    value={themeColors.bg}
                    onChange={(e) => onChangeThemeColor?.("bg", e.target.value)}
                  />
                </label>

                <label className="m3-row" style={{ cursor: "pointer" }}>
                  <div className="m3-row-text">
                    <span className="m3-row-title">Tekstkleur</span>
                    <span className="m3-row-subtitle">{themeColors.text}</span>
                  </div>
                  <input
                    type="color"
                    value={themeColors.text}
                    onChange={(e) => onChangeThemeColor?.("text", e.target.value)}
                  />
                </label>

                <label className="m3-row" style={{ cursor: "pointer" }}>
                  <div className="m3-row-text">
                    <span className="m3-row-title">Accentkleur</span>
                    <span className="m3-row-subtitle">{themeColors.accent}</span>
                  </div>
                  <input
                    type="color"
                    value={themeColors.accent}
                    onChange={(e) => onChangeThemeColor?.("accent", e.target.value)}
                  />
                </label>

                <div className="m3-row">
                  <div className="m3-row-text">
                    <span className="m3-row-title">Standaardkleuren</span>
                    <span className="m3-row-subtitle">Zet het thema terug naar de standaardwaarden.</span>
                  </div>
                  <div className="m3-row-End">
                    <button
                      type="button"
                      className="m3-row-action-btn"
                      onClick={() => onResetThemeColors?.()}
                    >
                      Herstellen
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === "weer" && (
        <div className="editor-panel">
          <div className="editor-header">
            <h2>Weer</h2>
          </div>

          <div className="m3-settings-list">
            <div className="m3-section">
              <span className="m3-section-title">Locatie &amp; eenheid</span>
              <div className="m3-group">
                <div className="m3-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
                  <span className="m3-row-title">Stad</span>
                  <input
                    type="text"
                    style={{
                      width: "100%",
                      boxSizing: "border-box",
                      background: "transparent",
                      color: "inherit",
                      border: "none",
                      padding: "4px 0",
                      fontFamily: "inherit",
                      fontSize: 15,
                      outline: "none",
                    }}
                    value={weatherCity}
                    onChange={(e) => onChangeWeatherCity?.(e.target.value)}
                    placeholder="Bijv. Amsterdam"
                  />
                </div>

                <div className="m3-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
                  <span className="m3-row-title">Land</span>
                  <input
                    type="text"
                    style={{
                      width: "100%",
                      boxSizing: "border-box",
                      background: "transparent",
                      color: "inherit",
                      border: "none",
                      padding: "4px 0",
                      fontFamily: "inherit",
                      fontSize: 15,
                      outline: "none",
                    }}
                    value={weatherCountry}
                    onChange={(e) => onChangeWeatherCountry?.(e.target.value)}
                    placeholder="Bijv. Nederland"
                  />
                </div>

                <div
                  className="m3-row"
                  role="switch"
                  tabIndex={0}
                  aria-checked={Boolean(weatherUseFahrenheit)}
                  onClick={() => onToggleWeatherFahrenheit?.()}
                  onKeyDown={(e) => {
                    if (e.key === " " || e.key === "Enter") {
                      e.preventDefault();
                      onToggleWeatherFahrenheit?.();
                    }
                  }}
                  style={{ cursor: "pointer" }}
                >
                  <div className="m3-row-text">
                    <span className="m3-row-title">Temperatuur in Fahrenheit (°F)</span>
                    <span className="m3-row-subtitle">
                      Standaard wordt Celsius (°C) gebruikt.
                    </span>
                  </div>
                  <button
                    type="button"
                    className={`m3-switch ${weatherUseFahrenheit ? "checked" : ""}`}
                    aria-label="Temperatuur in Fahrenheit"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleWeatherFahrenheit?.();
                    }}
                  >
                    <span className="m3-switch-track">
                      <span className="m3-switch-thumb">
                        <span className="material-symbols-rounded" aria-hidden="true">
                          {weatherUseFahrenheit ? "check" : "close"}
                        </span>
                      </span>
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === "optimalisatie" && (
        <div className="editor-panel">
          <div className="editor-header">
            <h2>Optimalisatie</h2>
          </div>

          <div className="m3-settings-list">
            <div className="m3-section">
              <span className="m3-section-title">Prestaties (Raspberry Pi OS)</span>
              <div className="m3-group">
                {(() => {
                  const optEnabled = Boolean(perfSettings.lowEffects || perfSettings.reduceAnimations);
                  const toggleOpt = () => {
                    const enabled = !optEnabled;
                    onChangePerfSettings?.({
                      reduceAnimations: enabled,
                      lowEffects: enabled,
                      disableSlideTransitions: enabled,
                      skipBootAnimation: enabled,
                    });
                  };
                  return (
                    <div
                      className="m3-row"
                      role="switch"
                      tabIndex={0}
                      aria-checked={optEnabled}
                      onClick={toggleOpt}
                      onKeyDown={(e) => {
                        if (e.key === " " || e.key === "Enter") {
                          e.preventDefault();
                          toggleOpt();
                        }
                      }}
                      style={{ cursor: "pointer" }}
                    >
                      <div className="m3-row-text">
                        <span className="m3-row-title">Geoptimaliseerde modus</span>
                        <span className="m3-row-subtitle">
                          Schakelt alle animaties, overgangen, blur-effecten en zware wijzerplaten uit voor maximale snelheid.
                        </span>
                      </div>
                      <button
                        type="button"
                        className={`m3-switch ${optEnabled ? "checked" : ""}`}
                        aria-label="Geoptimaliseerde modus"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleOpt();
                        }}
                      >
                        <span className="m3-switch-track">
                          <span className="m3-switch-thumb">
                            <span className="material-symbols-rounded" aria-hidden="true">
                              {optEnabled ? "check" : "close"}
                            </span>
                          </span>
                        </span>
                      </button>
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === "domein" && (
        <div className="editor-panel">
          <div className="editor-header">
            <h2>Domein</h2>
          </div>

          <div className="m3-settings-list">
            <div className="m3-section">
              <span className="m3-section-title">Aangepaste domeinen</span>
              <div className="m3-group">
                <div className="m3-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
                  <span className="m3-row-title">Editor domein</span>
                  <input
                    type="text"
                    style={{
                      width: "100%",
                      boxSizing: "border-box",
                      background: "transparent",
                      color: "inherit",
                      border: "none",
                      padding: "4px 0",
                      fontFamily: "inherit",
                      fontSize: 15,
                      outline: "none",
                    }}
                    value={domEditor}
                    onChange={(e) => setDomEditor(e.target.value)}
                    placeholder="bijv. editor.jouwdomein.nl"
                  />
                </div>
                <div className="m3-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
                  <span className="m3-row-title">Player domein</span>
                  <input
                    type="text"
                    style={{
                      width: "100%",
                      boxSizing: "border-box",
                      background: "transparent",
                      color: "inherit",
                      border: "none",
                      padding: "4px 0",
                      fontFamily: "inherit",
                      fontSize: 15,
                      outline: "none",
                    }}
                    value={domPlayer}
                    onChange={(e) => setDomPlayer(e.target.value)}
                    placeholder="bijv. player.jouwdomein.nl"
                  />
                </div>
                <div className="m3-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
                  <span className="m3-row-title">QR domein</span>
                  <input
                    type="text"
                    style={{
                      width: "100%",
                      boxSizing: "border-box",
                      background: "transparent",
                      color: "inherit",
                      border: "none",
                      padding: "4px 0",
                      fontFamily: "inherit",
                      fontSize: 15,
                      outline: "none",
                    }}
                    value={domQr}
                    onChange={(e) => setDomQr(e.target.value)}
                    placeholder="bijv. qr.jouwdomein.nl"
                  />
                </div>
              </div>
            </div>

            {onSaveDomains && (
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <button
                  type="button"
                  className="weather-test-chip active"
                  disabled={domBusy}
                  style={{ fontFamily: "inherit", padding: "8px 18px", fontWeight: 600 }}
                  onClick={async () => {
                    setDomBusy(true);
                    setDomStatus("");
                    try {
                      await onSaveDomains({
                        editorDomain: domEditor,
                        playerDomain: domPlayer,
                        qrDomain: domQr,
                      });
                      setDomStatus("Opgeslagen!");
                    } catch (err) {
                      setDomStatus(err?.message || "Opslaan mislukt");
                    } finally {
                      setDomBusy(false);
                    }
                  }}
                >
                  {domBusy ? "Opslaan..." : "Opslaan"}
                </button>
                {domStatus && (
                  <span style={{ fontSize: 13, opacity: 0.8 }}>{domStatus}</span>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === "over" && (
        <div className="editor-panel">
          <div className="editor-header">
            <h2>Over Wachtwijs</h2>
          </div>

          <div className="m3-settings-list">
            <div className="m3-section">
              <span className="m3-section-title">Applicatie</span>
              <div className="m3-group">
                <div className="m3-row">
                  <div className="m3-row-text">
                    <span className="m3-row-title">Editie</span>
                    <span className="m3-row-subtitle">Wachtwijs GitHub</span>
                  </div>
                </div>
                <div className="m3-row">
                  <div className="m3-row-text">
                    <span className="m3-row-title">Domein</span>
                    <span className="m3-row-subtitle">
                      {typeof window !== "undefined"
                        ? window.location.hostname || "Onbekend"
                        : "Onbekend"}
                    </span>
                  </div>
                </div>
                <div className="m3-row">
                  <div className="m3-row-text">
                    <span className="m3-row-title">Versie</span>
                    <span className="m3-row-subtitle">1.0.0</span>
                  </div>
                </div>
                <div className="m3-row">
                  <div className="m3-row-text">
                    <span className="m3-row-title">Auteurs</span>
                    <span className="m3-row-subtitle">
                      Renev., Rochel &amp; Warden
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
