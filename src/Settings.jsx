import { useState, useEffect } from "react";
import { ChipGroup } from "./ui";
import BootSplash from "./BootSplash";
import {
  APP_VERSION,
  isTauriEnv,
  getOfflineState,
  checkForOnlineUpdate,
  downloadOfflineBundle,
  checkForGitHubUpdate,
  installGitHubUpdate,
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
  updateInfo = null,
  currentVersion = APP_VERSION,
}) {
  return (
    <nav className="settings-sidebar m3-sidebar">
      <div className="m3-sidebar-group">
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
          className={`m3-sidebar-card ${activeTab === "startscherm" ? "active" : ""}`}
          onClick={() => onSelectTab("startscherm")}
        >
          <span className="m3-sidebar-icon badge-cyan" aria-hidden="true">
            <span className="material-symbols-rounded">home</span>
          </span>
          <span className="m3-sidebar-text">
            <span className="m3-sidebar-title">Startscherm</span>
            <span className="m3-sidebar-subtitle">Inactiviteit</span>
          </span>
        </button>

        <button
          type="button"
          className={`m3-sidebar-card ${activeTab === "updates" ? "active" : ""}`}
          onClick={() => onSelectTab("updates")}
        >
          <span
            className={`m3-sidebar-icon ${updateInfo?.available ? "badge-green" : "badge-cyan"}`}
            aria-hidden="true"
          >
            <span className="material-symbols-rounded">system_update</span>
          </span>
          <span className="m3-sidebar-text">
            <span className="m3-sidebar-title">Updates</span>
            <span className="m3-sidebar-subtitle">
              {updateInfo?.available
                ? `v${updateInfo.version} beschikbaar`
                : "GitHub-updates"}
            </span>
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
            <span className="m3-sidebar-title">Over Renev View</span>
            <span className="m3-sidebar-subtitle">v{currentVersion}</span>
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
  intervalSeconds = 20,
  onChangeIntervalSeconds,
  disableSlideTimer = false,
  onToggleDisableSlideTimer,
  configuredEditorDomain = "",
  configuredPlayerDomain = "",
  configuredQrDomain = "",
  onSaveDomains,
  idleReturnSeconds = 0,
  onChangeIdleReturnSeconds,
  updateInfo = null,
  onUpdateInfoChange,
  currentVersion = APP_VERSION,
}) {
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

  async function handleCheckGitHubUpdate() {
    if (offlineBusy) return;
    setOfflineBusy(true);
    setOfflineStatus("Controleren op updates via GitHub...");
    const res = await checkForGitHubUpdate();
    if (!res.ok) {
      setOfflineStatus(`Controleren mislukt: ${res.error}`);
    } else {
      onUpdateInfoChange?.(res);
      if (res.available) {
        setOfflineStatus(
          `Update beschikbaar: v${res.version}${res.prerelease ? " (pre-release)" : ""}`
        );
      } else {
        setOfflineStatus(`Je gebruikt de nieuwste versie (v${res.currentVersion}).`);
      }
    }
    setOfflineBusy(false);
  }

  async function handleInstallGitHubUpdate() {
    if (offlineBusy || !updateInfo?.available) return;
    setOfflineBusy(true);
    setIsDownloadingUpdate(true);
    setUpdateFadingOut(false);
    setOfflineStatus("Update voorbereiden...");
    try {
      await installGitHubUpdate((ev) => {
        if (ev?.phase === "downloading") {
          const pct =
            typeof ev.percent === "number" ? ` ${ev.percent}%` : "...";
          setOfflineStatus(`Update downloaden...${pct}`);
        } else if (ev?.phase === "installing") {
          setOfflineStatus("Update installeren, Renev View wordt herstart...");
        }
      });
      setOfflineStatus("Update installeren, Renev View wordt herstart...");
    } catch (err) {
      setIsDownloadingUpdate(false);
      setUpdateFadingOut(false);
      setOfflineStatus(
        `Installeren mislukt: ${err?.message || err || "Onbekende fout"}`
      );
    } finally {
      setOfflineBusy(false);
    }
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

      {activeTab === "updates" && (
        <div className="editor-panel">
          <div className="editor-header">
            <h2>Updates</h2>
          </div>

          <div className="m3-settings-list">
            <div className="m3-section">
              <span className="m3-section-title">GitHub-updates</span>
              <div className="m3-group">
                {isTauriEnv() ? (
                  <>
                    <div className="m3-row">
                      <div className="m3-row-text">
                        <span className="m3-row-title">
                          Huidige versie: v{currentVersion}
                        </span>
                        <span className="m3-row-subtitle">
                          {offlineStatus ||
                            (updateInfo?.available
                              ? `Update beschikbaar: v${updateInfo.version}${updateInfo.prerelease ? " (pre-release)" : ""}`
                              : "Controleert automatisch via GitHub Releases (inclusief pre-releases).")}
                        </span>
                      </div>
                    </div>
                    {updateInfo?.available && updateInfo?.notes && (
                      <div className="m3-row">
                        <div className="m3-row-text">
                          <span className="m3-row-title">
                            Wat is er nieuw in v{updateInfo.version}
                          </span>
                          <span
                            className="m3-row-subtitle"
                            style={{ whiteSpace: "pre-wrap" }}
                          >
                            {updateInfo.notes}
                          </span>
                        </div>
                      </div>
                    )}
                    <div className="m3-row">
                      <div className="m3-row-text">
                        <span className="m3-row-title">Software-update</span>
                      </div>
                      <div
                        className="m3-row-End"
                        style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}
                      >
                        <button
                          type="button"
                          className="m3-row-action-btn"
                          disabled={offlineBusy}
                          onClick={handleCheckGitHubUpdate}
                        >
                          Controleren
                        </button>
                        {updateInfo?.available && (
                          <button
                            type="button"
                            className="m3-row-action-btn store-install-btn"
                            disabled={offlineBusy}
                            onClick={handleInstallGitHubUpdate}
                          >
                            Update installeren
                          </button>
                        )}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="m3-row">
                    <div className="m3-row-text">
                      <span className="m3-row-title">
                        Huidige versie: v{currentVersion}
                      </span>
                      <span className="m3-row-subtitle">
                        Automatische GitHub-updates zijn beschikbaar in de Windows desktop-app (Renev View).
                      </span>
                    </div>
                  </div>
                )}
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

      {activeTab === "startscherm" && (
        <div className="editor-panel">
          <div className="editor-header">
            <h2>Startscherm</h2>
          </div>

          <div className="m3-settings-list">
            <div className="m3-section">
              <span className="m3-section-title">Inactiviteit</span>
              <div className="m3-group">
                <div className="m3-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
                  <span className="m3-row-title">Terug naar eerste pagina</span>
                  <span className="m3-row-subtitle">
                    Spring automatisch terug naar pagina 1 als het scherm even niet wordt gebruikt.
                  </span>
                  <ChipGroup
                    options={[
                      { id: 0, label: "Uit" },
                      { id: 30, label: "30 sec" },
                      { id: 60, label: "1 min" },
                      { id: 120, label: "2 min" },
                      { id: 300, label: "5 min" },
                      { id: 600, label: "10 min" },
                    ]}
                    value={Number(idleReturnSeconds) || 0}
                    onChange={(val) => onChangeIdleReturnSeconds?.(Number(val) || 0)}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === "over" && (
        <div className="editor-panel">
          <div className="editor-header">
            <h2>Over Renev View</h2>
          </div>

          <div className="m3-settings-list">
            <div className="m3-section">
              <span className="m3-section-title">Applicatie</span>
              <div className="m3-group">
                <div className="m3-row">
                  <div className="m3-row-text">
                    <span className="m3-row-title">Editie</span>
                    <span className="m3-row-subtitle">Renev View</span>
                  </div>
                </div>
                <div className="m3-row">
                  <div className="m3-row-text">
                    <span className="m3-row-title">Versie</span>
                    <span className="m3-row-subtitle">{currentVersion}</span>
                  </div>
                </div>
                <div className="m3-row">
                  <div className="m3-row-text">
                    <span className="m3-row-title">Auteur</span>
                    <span className="m3-row-subtitle">
                      Renev.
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
