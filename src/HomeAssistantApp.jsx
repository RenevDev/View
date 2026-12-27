import { useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { BottomSheet, SettingsSection, SettingsRow } from "./ui";
import { isTauriEnv } from "./offline";
import { SHEET_INPUT_STYLE } from "./StoreApp";
import homeAssistantLogo from "./assets/home-assistant-logo.svg";

const HA_STORAGE_KEY = "wachtwijs_ha_config";
const HA_HIDDEN_KEY = "wachtwijs_ha_hidden_entities";

export function loadHaHiddenEntities() {
  try {
    const raw = localStorage.getItem(HA_HIDDEN_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function saveHaHiddenEntities(ids) {
  try {
    localStorage.setItem(HA_HIDDEN_KEY, JSON.stringify(ids));
  } catch {}
}

export function HaRoomsSidebar({
  rooms = [],
  selectedRoomId = "all",
  onSelectRoom,
  totalVisibleCount = 0,
  hiddenCount = 0,
}) {
  return (
    <nav className="settings-sidebar m3-sidebar ha-rooms-sidebar">
      <div className="m3-sidebar-group">
        <button
          type="button"
          className={`m3-sidebar-card ${selectedRoomId === "all" ? "active" : ""}`}
          onClick={() => onSelectRoom?.("all")}
        >
          <span className="m3-sidebar-icon badge-cyan" aria-hidden="true">
            <span className="material-symbols-rounded">home</span>
          </span>
          <span className="m3-sidebar-text">
            <span className="m3-sidebar-title">Alle kamers</span>
            <span className="m3-sidebar-subtitle">
              {totalVisibleCount === 1 ? "1 apparaat" : `${totalVisibleCount} apparaten`}
            </span>
          </span>
        </button>

        {rooms.map((room) => (
          <button
            key={room.id}
            type="button"
            className={`m3-sidebar-card ${selectedRoomId === room.id ? "active" : ""}`}
            onClick={() => onSelectRoom?.(room.id)}
          >
            <span className="m3-sidebar-icon badge-green" aria-hidden="true">
              <span className="material-symbols-rounded">meeting_room</span>
            </span>
            <span className="m3-sidebar-text">
              <span className="m3-sidebar-title">{room.name}</span>
              <span className="m3-sidebar-subtitle">
                {room.tempText ? `${room.tempText} • ${room.count}` : `${room.count} apparaten`}
              </span>
            </span>
          </button>
        ))}

        <button
          type="button"
          className={`m3-sidebar-card ${selectedRoomId === "hidden" ? "active" : ""}`}
          onClick={() => onSelectRoom?.("hidden")}
        >
          <span className="m3-sidebar-icon badge-gray" aria-hidden="true">
            <span className="material-symbols-rounded">visibility_off</span>
          </span>
          <span className="m3-sidebar-text">
            <span className="m3-sidebar-title">Verborgen</span>
            <span className="m3-sidebar-subtitle">
              {hiddenCount === 1 ? "1 apparaat" : `${hiddenCount} apparaten`}
            </span>
          </span>
        </button>
      </div>
    </nav>
  );
}

const CONTROLLABLE_DOMAINS = new Set([
  "light",
  "switch",
  "fan",
  "input_boolean",
  "scene",
  "script",
  "climate",
]);

function loadHaConfig() {
  try {
    const raw = localStorage.getItem(HA_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.url === "string" && parsed.url.trim()) {
      return {
        url: parsed.url.trim(),
        token: typeof parsed.token === "string" ? parsed.token.trim() : "",
        locationName: typeof parsed.locationName === "string" ? parsed.locationName : "",
      };
    }
  } catch {}
  return null;
}

function saveHaConfig(cfg) {
  try {
    if (!cfg) {
      localStorage.removeItem(HA_STORAGE_KEY);
    } else {
      localStorage.setItem(HA_STORAGE_KEY, JSON.stringify(cfg));
    }
  } catch {}
}

function normalizeClientUrl(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `http://${trimmed}`;
}

function getEntityDomain(entityId) {
  return String(entityId || "").split(".")[0] || "";
}

function getEntityIcon(entity) {
  const domain = getEntityDomain(entity.entity_id);
  const isOn = entity.state === "on" || (domain === "climate" && entity.state !== "off");
  if (domain === "light") return isOn ? "lightbulb" : "lightbulb_outline";
  if (domain === "switch" || domain === "input_boolean") return isOn ? "toggle_on" : "toggle_off";
  if (domain === "fan") return "mode_fan";
  if (domain === "climate") return "thermostat";
  if (domain === "scene") return "auto_awesome";
  if (domain === "script") return "play_circle";
  return "devices_other";
}

function getEntityStateLabel(entity) {
  const domain = getEntityDomain(entity.entity_id);
  const s = String(entity.state || "");
  if (s === "unavailable") return "Niet beschikbaar";
  if (domain === "scene" || domain === "script") return "Activeren";
  if (domain === "climate") {
    const temp = entity.attributes?.current_temperature;
    return temp !== undefined ? `${temp}°` : s;
  }
  if (s === "on") {
    const bri = entity.attributes?.brightness;
    if (domain === "light" && typeof bri === "number") {
      return `${Math.round((bri / 255) * 100)}%`;
    }
    return "Aan";
  }
  if (s === "off") return "Uit";
  return s;
}

export function HomeAssistantApp({
  viewMode = "web",
  selectedRoomId = "all",
  hiddenEntities = [],
  onHideEntity,
  onUnhideEntity,
  onRoomsMetaChange,
  reloadNonce = 0,
  settingsOpen = false,
  onOpenSettings,
  onCloseSettings,
  onConnectionChange,
}) {
  const [config, setConfig] = useState(() => loadHaConfig());
  const [autoLoginOpen, setAutoLoginOpen] = useState(() => !loadHaConfig()?.url);
  const [iframeUrl, setIframeUrl] = useState("");
  const [starting, setStarting] = useState(false);
  const [localReload, setLocalReload] = useState(0);

  const [urlInput, setUrlInput] = useState(() => loadHaConfig()?.url || "");
  const [tokenInput, setTokenInput] = useState(() => loadHaConfig()?.token || "");
  const [showToken, setShowToken] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [canForceOpen, setCanForceOpen] = useState(false);

  const [roomsData, setRoomsData] = useState({ areas: [], states: [] });
  const [roomsLoading, setRoomsLoading] = useState(false);
  const [roomsError, setRoomsError] = useState("");
  const [roomsEditMode, setRoomsEditMode] = useState(false);
  const [domainFilter, setDomainFilter] = useState("all");

  const sheetOpen = Boolean(settingsOpen || (!config?.url && autoLoginOpen));

  useEffect(() => {
    onConnectionChange?.(Boolean(config?.url));
  }, [config?.url, onConnectionChange]);

  useEffect(() => {
    if (sheetOpen) {
      setUrlInput(config?.url || "");
      setTokenInput(config?.token || "");
      setErrorMsg("");
      setCanForceOpen(false);
    }
  }, [sheetOpen, config?.url, config?.token]);

  useEffect(() => {
    let cancelled = false;
    async function bootProxy() {
      if (!config?.url) {
        setIframeUrl("");
        setStarting(false);
        return;
      }
      if (!isTauriEnv()) {
        setIframeUrl(normalizeClientUrl(config.url));
        setStarting(false);
        return;
      }
      setStarting(true);
      setErrorMsg("");
      try {
        const info = await invoke("ha_start_proxy", {
          url: config.url,
          token: config.token || "",
        });
        if (!cancelled) {
          setIframeUrl(info?.iframeUrl || normalizeClientUrl(config.url));
          setLocalReload((n) => n + 1);
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(String(err || "Kan lokale Home Assistant proxy niet starten."));
          setIframeUrl("");
          setAutoLoginOpen(true);
        }
      } finally {
        if (!cancelled) setStarting(false);
      }
    }
    bootProxy();
    return () => {
      cancelled = true;
    };
  }, [config?.url, config?.token]);

  useEffect(() => {
    if (viewMode !== "native" || !config?.url || !config?.token || !isTauriEnv()) return;
    let cancelled = false;

    async function loadRooms(showSpinner = false) {
      if (showSpinner) setRoomsLoading(true);
      setRoomsError("");
      try {
        const res = await invoke("ha_fetch_rooms", {
          url: config.url,
          token: config.token,
        });
        if (!cancelled) {
          setRoomsData({
            areas: Array.isArray(res?.areas) ? res.areas : [],
            states: Array.isArray(res?.states) ? res.states : [],
          });
        }
      } catch (err) {
        if (!cancelled) {
          setRoomsError(String(err || "Kan kamers niet ophalen uit Home Assistant."));
        }
      } finally {
        if (!cancelled) setRoomsLoading(false);
      }
    }

    loadRooms(roomsData.states.length === 0);
    const interval = setInterval(() => loadRooms(false), 10000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [viewMode, config?.url, config?.token, reloadNonce]);

  const hiddenSet = useMemo(() => new Set(hiddenEntities), [hiddenEntities]);

  const { roomGroups, hiddenList } = useMemo(() => {
    const stateMap = new Map();
    for (const st of roomsData.states || []) {
      if (st?.entity_id) stateMap.set(st.entity_id, st);
    }

    const hiddenItems = [];
    const seenHidden = new Set();
    for (const eid of hiddenEntities) {
      const st = stateMap.get(eid);
      if (st && !seenHidden.has(eid)) {
        seenHidden.add(eid);
        hiddenItems.push(st);
      }
    }

    const groups = [];
    for (const area of roomsData.areas || []) {
      const devices = [];
      let tempText = "";
      for (const eid of area.entities || []) {
        const st = stateMap.get(eid);
        if (!st) continue;
        const domain = getEntityDomain(eid);
        if (CONTROLLABLE_DOMAINS.has(domain)) {
          if (!hiddenSet.has(eid)) devices.push(st);
        } else if (
          !tempText &&
          domain === "sensor" &&
          st.attributes?.device_class === "temperature" &&
          !Number.isNaN(Number(st.state))
        ) {
          tempText = `${st.state}${st.attributes?.unit_of_measurement || "°C"}`;
        }
      }
      if (devices.length > 0) {
        groups.push({ id: area.id, name: area.name || area.id, tempText, devices });
      }
    }

    if (groups.length > 0) return { roomGroups: groups, hiddenList: hiddenItems };

    const fallback = [
      { id: "light", name: "Verlichting", domains: ["light"] },
      { id: "switch", name: "Schakelaars", domains: ["switch", "input_boolean", "fan"] },
      { id: "climate", name: "Klimaat", domains: ["climate"] },
      { id: "scene", name: "Scènes", domains: ["scene", "script"] },
    ];
    const fbGroups = fallback
      .map((g) => ({
        id: g.id,
        name: g.name,
        tempText: "",
        devices: (roomsData.states || []).filter(
          (st) => g.domains.includes(getEntityDomain(st.entity_id)) && !hiddenSet.has(st.entity_id)
        ),
      }))
      .filter((g) => g.devices.length > 0);
    return { roomGroups: fbGroups, hiddenList: hiddenItems };
  }, [roomsData, hiddenEntities, hiddenSet]);

  useEffect(() => {
    onRoomsMetaChange?.({
      rooms: roomGroups.map((r) => ({
        id: r.id,
        name: r.name,
        tempText: r.tempText,
        count: r.devices.length,
      })),
      totalVisibleCount: roomGroups.reduce((acc, r) => acc + r.devices.length, 0),
      hiddenCount: hiddenList.length,
    });
  }, [roomGroups, hiddenList.length, onRoomsMetaChange]);

  async function handleToggleEntity(entity) {
    if (!config?.url || !config?.token || !isTauriEnv()) return;
    const domain = getEntityDomain(entity.entity_id);
    let service = "toggle";
    let targetDomain = domain;
    let nextState = entity.state === "on" ? "off" : "on";

    if (domain === "scene" || domain === "script") {
      service = "turn_on";
      nextState = entity.state;
    } else if (domain === "climate") {
      service = entity.state === "off" ? "turn_on" : "turn_off";
      nextState = entity.state === "off" ? "heat" : "off";
    } else if (domain === "input_boolean" || domain === "light" || domain === "switch" || domain === "fan") {
      service = entity.state === "on" ? "turn_off" : "turn_on";
    }

    setRoomsData((prev) => ({
      ...prev,
      states: prev.states.map((st) =>
        st.entity_id === entity.entity_id ? { ...st, state: nextState } : st
      ),
    }));

    try {
      await invoke("ha_call_service", {
        url: config.url,
        token: config.token,
        domain: targetDomain,
        service,
        entityId: entity.entity_id,
      });
    } catch {
      // Negeer; volgende poll herstelt de echte status
    }
  }

  async function handleRoomAllOff(room) {
    for (const entity of room.devices || []) {
      const domain = getEntityDomain(entity.entity_id);
      if (
        (domain === "light" || domain === "switch" || domain === "fan" || domain === "input_boolean") &&
        entity.state === "on"
      ) {
        handleToggleEntity(entity);
      }
    }
  }

  function handleCloseSheet() {
    setAutoLoginOpen(false);
    onCloseSettings?.();
  }

  async function applyConnection(rawUrl, rawToken, { skipTest = false } = {}) {
    const cleanUrl = normalizeClientUrl(rawUrl);
    const cleanToken = String(rawToken || "").trim();
    if (!cleanUrl) {
      setErrorMsg("Vul een geldige Home Assistant URL in.");
      setCanForceOpen(false);
      return;
    }

    setBusy(true);
    setErrorMsg("");
    setCanForceOpen(false);

    try {
      let locationName = "";
      let finalUrl = cleanUrl;

      if (isTauriEnv() && !skipTest) {
        const res = await invoke("ha_test_connection", {
          url: cleanUrl,
          token: cleanToken,
        });
        locationName = res?.locationName || "";
        if (res?.normalizedOrigin && !/^https?:\/\/[^/]+\/.+/i.test(cleanUrl)) {
          finalUrl = res.normalizedOrigin;
        }
      }

      if (isTauriEnv()) {
        const info = await invoke("ha_start_proxy", {
          url: finalUrl,
          token: cleanToken,
        });
        setIframeUrl(info?.iframeUrl || finalUrl);
      } else {
        setIframeUrl(finalUrl);
      }

      const nextCfg = {
        url: finalUrl,
        token: cleanToken,
        locationName,
      };
      saveHaConfig(nextCfg);
      setConfig(nextCfg);
      setAutoLoginOpen(false);
      setLocalReload((n) => n + 1);
      onCloseSettings?.();
    } catch (err) {
      setErrorMsg(String(err || "Verbinding met Home Assistant mislukt."));
      setCanForceOpen(true);
    } finally {
      setBusy(false);
    }
  }

  function handleDisconnect() {
    saveHaConfig(null);
    setConfig(null);
    setIframeUrl("");
    setUrlInput("");
    setTokenInput("");
    setErrorMsg("");
    setCanForceOpen(false);
    onCloseSettings?.();
    setAutoLoginOpen(true);
  }

  function handleSubmit(e) {
    e.preventDefault();
    applyConnection(urlInput, tokenInput);
  }

  const visibleRooms =
    selectedRoomId === "all"
      ? roomGroups
      : roomGroups.filter((g) => g.id === selectedRoomId);

  return (
    <div className="ha-app-shell">
      {!config?.url ? (
        <div className="ha-setup-wrap">
          <div className="ha-empty-state">
            <img src={homeAssistantLogo} alt="" className="ha-empty-logo" />
            <h2>Home Assistant</h2>
            <p>Koppel je server om je dashboard te openen.</p>
            <button
              type="button"
              className="m3-row-action-btn store-install-btn"
              onClick={() => setAutoLoginOpen(true)}
            >
              Verbinden
            </button>
          </div>
        </div>
      ) : viewMode === "native" ? (
        !config.token ? (
          <div className="ha-setup-wrap">
            <div className="ha-empty-state">
              <img src={homeAssistantLogo} alt="" className="ha-empty-logo" />
              <h2>Access token nodig</h2>
              <p>Voeg een Long-Lived Access Token toe om kamers en apparaten native te bedienen.</p>
              <button
                type="button"
                className="m3-row-action-btn store-install-btn"
                onClick={() => onOpenSettings?.()}
              >
                Token instellen
              </button>
            </div>
          </div>
        ) : roomsLoading && roomGroups.length === 0 ? (
          <div className="ha-setup-wrap">
            <div className="ha-loading-state">
              <img src={homeAssistantLogo} alt="" className="ha-empty-logo" />
              <p>Kamers laden...</p>
            </div>
          </div>
        ) : roomsError && roomGroups.length === 0 ? (
          <div className="ha-setup-wrap">
            <div className="ha-empty-state">
              <img src={homeAssistantLogo} alt="" className="ha-empty-logo" />
              <h2>Kamers niet beschikbaar</h2>
              <p>{roomsError}</p>
            </div>
          </div>
        ) : (
          <div className="ha-native-shell">
            <div className="ha-native-inner">
              <div className="ha-native-toolbar">
                <h2>
                  {selectedRoomId === "hidden"
                    ? "Verborgen apparaten"
                    : selectedRoomId === "all"
                      ? "Alle kamers"
                      : roomGroups.find((r) => r.id === selectedRoomId)?.name || "Kamers"}
                </h2>
                {selectedRoomId !== "hidden" && (
                  <button
                    type="button"
                    className={`m3-row-action-btn${roomsEditMode ? " store-install-btn" : ""}`}
                    onClick={() => setRoomsEditMode((v) => !v)}
                  >
                    {roomsEditMode ? "Klaar" : "Bewerken"}
                  </button>
                )}
              </div>

              {selectedRoomId !== "hidden" && (
                <div className="ha-filter-bar">
                  {[
                    { id: "all", label: "Alles" },
                    { id: "on", label: "Aan" },
                    { id: "light", label: "Lampen" },
                    { id: "switch", label: "Schakelaars" },
                    { id: "scene", label: "Scènes" },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className={`weather-test-chip${domainFilter === f.id ? " active" : ""}`}
                      onClick={() => setDomainFilter(f.id)}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              )}

              {selectedRoomId === "hidden" ? (
                hiddenList.length === 0 ? (
                  <div className="ha-empty-state" style={{ margin: "auto" }}>
                    <p>Geen verborgen apparaten.</p>
                  </div>
                ) : (
                  <div className="m3-group">
                    {hiddenList.map((entity) => (
                      <div key={entity.entity_id} className="m3-row">
                        <div className="m3-row-text">
                          <span className="m3-row-title">
                            {entity.attributes?.friendly_name || entity.entity_id}
                          </span>
                          <span className="m3-row-subtitle">{entity.entity_id}</span>
                        </div>
                        <button
                          type="button"
                          className="m3-row-action-btn"
                          onClick={() => onUnhideEntity?.(entity.entity_id)}
                        >
                          Herstellen
                        </button>
                      </div>
                    ))}
                  </div>
                )
              ) : visibleRooms.length === 0 ? (
                <div className="ha-empty-state" style={{ margin: "auto" }}>
                  <p>Geen bedienbare apparaten gevonden.</p>
                </div>
              ) : (
                visibleRooms
                  .map((room) => {
                    const filteredDevices = room.devices.filter((entity) => {
                      const d = getEntityDomain(entity.entity_id);
                      if (domainFilter === "on") return entity.state === "on";
                      if (domainFilter === "light") return d === "light";
                      if (domainFilter === "switch") return d === "switch" || d === "input_boolean" || d === "fan";
                      if (domainFilter === "scene") return d === "scene" || d === "script";
                      return true;
                    });
                    return { ...room, filteredDevices };
                  })
                  .filter((room) => room.filteredDevices.length > 0)
                  .map((room) => {
                    const onCount = room.filteredDevices.filter((e) => e.state === "on").length;
                    return (
                  <section key={room.id} className="ha-room-section">
                    <div className="ha-room-header">
                      <h3>{room.name}</h3>
                      <div className="ha-room-badges">
                        {onCount > 0 && <span className="ha-room-meta">{onCount} aan</span>}
                        {room.tempText && <span className="ha-room-meta">{room.tempText}</span>}
                        {onCount > 0 && !roomsEditMode && (
                          <button
                            type="button"
                            className="weather-test-chip"
                            onClick={() => handleRoomAllOff(room)}
                          >
                            Alles uit
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="ha-device-grid">
                      {room.filteredDevices.map((entity) => {
                        const domain = getEntityDomain(entity.entity_id);
                        const isOn =
                          entity.state === "on" ||
                          (domain === "climate" && entity.state !== "off");
                        const disabled = entity.state === "unavailable";
                        const name =
                          entity.attributes?.friendly_name || entity.entity_id;
                        return (
                          <div key={entity.entity_id} className="ha-device-tile-wrap">
                            <button
                              type="button"
                              disabled={disabled && !roomsEditMode}
                              className={`ha-device-tile${isOn ? " is-on" : ""}${domain === "light" ? " is-light" : ""}`}
                              onClick={() => {
                                if (roomsEditMode) {
                                  onHideEntity?.(entity.entity_id);
                                } else {
                                  handleToggleEntity(entity);
                                }
                              }}
                            >
                              <span className="ha-device-icon" aria-hidden="true">
                                <span className="material-symbols-rounded">
                                  {getEntityIcon(entity)}
                                </span>
                              </span>
                              <span className="ha-device-text">
                                <span className="ha-device-name">{name}</span>
                                <span className="ha-device-state">
                                  {roomsEditMode ? "Klik om te verbergen" : getEntityStateLabel(entity)}
                                </span>
                              </span>
                            </button>
                            {roomsEditMode && (
                              <button
                                type="button"
                                className="ha-device-hide-btn"
                                title="Apparaat verbergen"
                                aria-label={`${name} verbergen`}
                                onClick={() => onHideEntity?.(entity.entity_id)}
                              >
                                <span className="material-symbols-rounded" aria-hidden="true">
                                  visibility_off
                                </span>
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </section>
                    );
                  })
              )}
            </div>
          </div>
        )
      ) : starting ? (
        <div className="ha-setup-wrap">
          <div className="ha-loading-state">
            <img src={homeAssistantLogo} alt="" className="ha-empty-logo" />
            <p>Home Assistant laden...</p>
          </div>
        </div>
      ) : iframeUrl ? (
        <iframe
          key={`${iframeUrl}-${reloadNonce}-${localReload}`}
          src={iframeUrl}
          title="Home Assistant"
          className="ha-iframe"
          allow="clipboard-read; clipboard-write; fullscreen; microphone; camera; autoplay"
        />
      ) : (
        <div className="ha-setup-wrap">
          <div className="ha-empty-state">
            <img src={homeAssistantLogo} alt="" className="ha-empty-logo" />
            <h2>Home Assistant</h2>
            <p>De verbinding kon niet worden gestart.</p>
            <button
              type="button"
              className="m3-row-action-btn store-install-btn"
              onClick={() => setAutoLoginOpen(true)}
            >
              Opnieuw instellen
            </button>
          </div>
        </div>
      )}

      <BottomSheet
        open={sheetOpen}
        onClose={handleCloseSheet}
        title={config?.url ? "Home Assistant" : "Verbinden met Home Assistant"}
        maxWidth={560}
      >
        <form className="m3-settings-list" onSubmit={handleSubmit}>
          <SettingsSection title="Verbinding">
            <SettingsRow title="Home Assistant URL" stacked>
              <input
                type="text"
                style={SHEET_INPUT_STYLE}
                placeholder="http://homeassistant.local:8123"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                autoComplete="off"
                spellCheck={false}
                autoFocus
              />
            </SettingsRow>

            <SettingsRow
              title="Long-Lived Access Token"
              subtitle="Optioneel — logt automatisch in. Laat leeg om zelf in te loggen."
              stacked
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <input
                  type={showToken ? "text" : "password"}
                  style={{ ...SHEET_INPUT_STYLE, flex: 1, minWidth: 0 }}
                  placeholder="Plak hier je access token"
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  autoComplete="off"
                  spellCheck={false}
                />
                <button
                  type="button"
                  className="weather-test-chip"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: "6px 10px",
                  }}
                  title={showToken ? "Token verbergen" : "Token tonen"}
                  aria-label={showToken ? "Token verbergen" : "Token tonen"}
                  onClick={() => setShowToken((v) => !v)}
                >
                  <span className="material-symbols-rounded" style={{ fontSize: 18 }}>
                    {showToken ? "visibility_off" : "visibility"}
                  </span>
                </button>
              </div>
            </SettingsRow>
          </SettingsSection>

          {errorMsg && (
            <div className="store-error-row" role="alert">
              <span className="material-symbols-rounded" aria-hidden="true">
                error
              </span>
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="store-sheet-footer">
            <div className="store-sheet-footer-left">
              <button
                type="submit"
                className="m3-row-action-btn store-install-btn"
                disabled={busy || !urlInput.trim()}
              >
                {busy ? "Verbinden..." : "Verbinden"}
              </button>

              {canForceOpen && (
                <button
                  type="button"
                  className="m3-row-action-btn store-secondary-btn"
                  disabled={busy || !urlInput.trim()}
                  onClick={() => applyConnection(urlInput, tokenInput, { skipTest: true })}
                >
                  Toch openen
                </button>
              )}
            </div>

            {config?.url && (
              <button
                type="button"
                className="m3-row-action-btn store-danger-btn"
                disabled={busy}
                onClick={handleDisconnect}
              >
                Ontkoppelen
              </button>
            )}
          </div>
        </form>
      </BottomSheet>
    </div>
  );
}
