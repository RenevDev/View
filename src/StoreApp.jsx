import { useEffect, useMemo, useRef, useState } from "react";
import { BottomSheet, SettingsSection, SettingsRow, ChipGroup } from "./ui";
import homeAssistantLogo from "./assets/home-assistant-logo.svg";

export const INSTALLED_APPS_STORAGE_KEY = "wachtwijs_installed_apps";
export const CUSTOM_APPS_STORAGE_KEY = "wachtwijs_custom_apps";
export const STORE_WEB_OVERRIDES_KEY = "wachtwijs_store_web_overrides";

export const SHEET_INPUT_STYLE = {
  width: "100%",
  boxSizing: "border-box",
  background: "transparent",
  color: "var(--box-fg, #000000)",
  border: "none",
  padding: "4px 0",
  fontFamily: "inherit",
  fontSize: 15,
  outline: "none",
};

export const STORE_CATEGORIES = [
  { id: "smart-home", label: "Smart Home", icon: "home", badge: "badge-cyan" },
  { id: "media", label: "Media", icon: "play_circle", badge: "badge-yellow" },
  { id: "productiviteit", label: "Productiviteit", icon: "calendar_today", badge: "badge-green" },
  { id: "nieuws", label: "Nieuws & Info", icon: "newspaper", badge: "badge-purple" },
];

export const STORE_TAB_IDS = [
  ...STORE_CATEGORIES.map((c) => c.id),
  "geinstalleerd",
];

const CATEGORY_MAP = Object.fromEntries(
  STORE_CATEGORIES.map((c) => [c.id, c])
);

const MONOGRAM_COLORS = [
  "#2563eb",
  "#0284c7",
  "#0d9488",
  "#4f46e5",
  "#7c3aed",
  "#db2777",
  "#d97706",
];

export const STORE_APPS = [
  {
    id: "home-assistant",
    name: "Home Assistant",
    category: "smart-home",
    kind: "home-assistant",
    description: "Dashboard en bediening via URL en optioneel token",
    logo: homeAssistantLogo,
    page: "home-assistant",
  },
  {
    id: "spotify",
    name: "Spotify",
    category: "media",
    kind: "web",
    url: "https://open.spotify.com/",
    useProxy: true,
    description: "Muziek en podcasts via Spotify Web",
    page: "web:spotify",
  },
  {
    id: "youtube",
    name: "YouTube",
    category: "media",
    kind: "web",
    url: "https://www.youtube.com/",
    useProxy: true,
    description: "Video's en livestreams bekijken",
    page: "web:youtube",
  },
  {
    id: "youtube-music",
    name: "YouTube Music",
    category: "media",
    kind: "web",
    url: "https://music.youtube.com/",
    useProxy: true,
    description: "Muziek streamen via YouTube Music",
    page: "web:youtube-music",
  },
  {
    id: "nederland-fm",
    name: "Nederland.fm",
    category: "media",
    kind: "web",
    url: "https://www.nederland.fm/",
    useProxy: true,
    description: "Nederlandse radiozenders live luisteren",
    page: "web:nederland-fm",
  },
  {
    id: "google-calendar",
    name: "Google Agenda",
    category: "productiviteit",
    kind: "web",
    url: "https://calendar.google.com/",
    useProxy: true,
    description: "Agenda en afspraken bekijken",
    page: "web:google-calendar",
  },
  {
    id: "notion",
    name: "Notion",
    category: "productiviteit",
    kind: "web",
    url: "https://www.notion.so/",
    useProxy: true,
    description: "Notities, taken en werkruimtes",
    page: "web:notion",
  },
  {
    id: "excalidraw",
    name: "Excalidraw",
    category: "productiviteit",
    kind: "web",
    url: "https://excalidraw.com/",
    useProxy: false,
    description: "Snel schetsen en whiteboard op je scherm",
    page: "web:excalidraw",
  },
  {
    id: "nos",
    name: "NOS",
    category: "nieuws",
    kind: "web",
    url: "https://nos.nl/",
    useProxy: true,
    description: "Actueel Nederlands nieuws en sport",
    page: "web:nos",
  },
  {
    id: "buienradar",
    name: "Buienradar",
    category: "nieuws",
    kind: "web",
    url: "https://www.buienradar.nl/",
    useProxy: true,
    description: "Actuele neerslagradar en weersverwachting",
    page: "web:buienradar",
  },
  {
    id: "ov-9292",
    name: "9292",
    category: "nieuws",
    kind: "web",
    url: "https://9292.nl/",
    useProxy: true,
    description: "OV-reisplanner voor trein, bus en tram",
    page: "web:ov-9292",
  },
  {
    id: "wikipedia",
    name: "Wikipedia",
    category: "nieuws",
    kind: "web",
    url: "https://nl.wikipedia.org/",
    useProxy: true,
    description: "Vrije encyclopedie in het Nederlands",
    page: "web:wikipedia",
  },
];

export function normalizeWebUrl(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return "";
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "";
    if (!parsed.hostname) return "";
    return parsed.href;
  } catch {
    return "";
  }
}

function getHostname(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

function isLocalHostname(host) {
  const h = String(host || "").toLowerCase();
  if (!h) return true;
  if (h === "localhost" || h.endsWith(".local") || h.endsWith(".lan")) return true;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(h)) return true;
  if (h.includes(":")) return true;
  return false;
}

export function deriveAppNameFromUrl(rawUrl) {
  const clean = normalizeWebUrl(rawUrl);
  if (!clean) return "Web-app";
  const host = getHostname(clean).replace(/^www\./i, "");
  if (!host) return "Web-app";
  if (isLocalHostname(host)) return host;
  const first = host.split(".")[0] || host;
  return first.charAt(0).toUpperCase() + first.slice(1);
}

function getMonogramColor(seed) {
  const str = String(seed || "a");
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) | 0;
  }
  return MONOGRAM_COLORS[Math.abs(hash) % MONOGRAM_COLORS.length];
}

export function StoreAppIcon({ app }) {
  const [imgFailed, setImgFailed] = useState(false);

  const host = app?.url ? getHostname(app.url) : "";
  const faviconUrl =
    !app?.logo && host && !isLocalHostname(host)
      ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`
      : "";

  useEffect(() => {
    setImgFailed(false);
  }, [faviconUrl, app?.logo]);

  if (app?.logo) {
    return <img src={app.logo} alt="" className="store-app-icon-img" />;
  }

  if (faviconUrl && !imgFailed) {
    return (
      <img
        src={faviconUrl}
        alt=""
        className="store-app-icon-img is-favicon"
        onError={() => setImgFailed(true)}
      />
    );
  }

  const label = (app?.name || host || "W").trim();
  const initial = label ? label.charAt(0).toUpperCase() : "W";
  return (
    <span
      className="store-monogram"
      style={{ background: getMonogramColor(label || host) }}
      aria-hidden="true"
    >
      {initial}
    </span>
  );
}

export function loadInstalledApps() {
  try {
    const raw = localStorage.getItem(INSTALLED_APPS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const validIds = new Set(STORE_APPS.map((a) => a.id));
    return parsed.filter((id) => typeof id === "string" && validIds.has(id));
  } catch {
    return [];
  }
}

export function saveInstalledApps(ids) {
  try {
    localStorage.setItem(INSTALLED_APPS_STORAGE_KEY, JSON.stringify(ids));
  } catch {}
}

export function loadCustomApps() {
  try {
    const raw = localStorage.getItem(CUSTOM_APPS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((a) => a && typeof a.id === "string" && typeof a.url === "string" && normalizeWebUrl(a.url))
      .map((a) => {
        const mappedCat = a.category === "overig" ? "nieuws" : a.category;
        return {
          id: a.id,
          name: typeof a.name === "string" && a.name.trim() ? a.name.trim() : deriveAppNameFromUrl(a.url),
          url: normalizeWebUrl(a.url),
          category: CATEGORY_MAP[mappedCat] ? mappedCat : "nieuws",
          useProxy: a.useProxy !== false,
        };
      });
  } catch {
    return [];
  }
}

export function saveCustomApps(apps) {
  try {
    localStorage.setItem(CUSTOM_APPS_STORAGE_KEY, JSON.stringify(apps));
  } catch {}
}

export function loadStoreWebOverrides() {
  try {
    const raw = localStorage.getItem(STORE_WEB_OVERRIDES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function saveStoreWebOverrides(overrides) {
  try {
    localStorage.setItem(STORE_WEB_OVERRIDES_KEY, JSON.stringify(overrides));
  } catch {}
}

export function WebAppFormSheet({
  open,
  onClose,
  mode = "add",
  initialApp = null,
  defaultCategory = "nieuws",
  onSave,
  onDelete,
}) {
  const [urlInput, setUrlInput] = useState("");
  const [nameInput, setNameInput] = useState("");
  const [categoryInput, setCategoryInput] = useState("nieuws");
  const [useProxyInput, setUseProxyInput] = useState(true);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    if (!open) return;
    if (mode === "edit" && initialApp) {
      setUrlInput(initialApp.url || "");
      setNameInput(initialApp.name || "");
      setCategoryInput(CATEGORY_MAP[initialApp.category] ? initialApp.category : "nieuws");
      setUseProxyInput(initialApp.useProxy !== false);
    } else {
      setUrlInput("");
      setNameInput("");
      setCategoryInput(CATEGORY_MAP[defaultCategory] ? defaultCategory : "nieuws");
      setUseProxyInput(true);
    }
    setFormError("");
  }, [open, mode, initialApp, defaultCategory]);

  const previewUrl = normalizeWebUrl(urlInput);
  const autoName = deriveAppNameFromUrl(previewUrl || urlInput);
  const previewApp = {
    name: nameInput.trim() || autoName,
    url: previewUrl,
  };

  function handleSubmit(e) {
    e.preventDefault();
    const cleanUrl = normalizeWebUrl(urlInput);
    if (!cleanUrl) {
      setFormError("Vul een geldige URL in, bijvoorbeeld https://open.spotify.com.");
      return;
    }
    const cleanName = nameInput.trim() || deriveAppNameFromUrl(cleanUrl);
    onSave?.({
      name: cleanName,
      url: cleanUrl,
      category: categoryInput,
      useProxy: useProxyInput,
    });
    onClose?.();
  }

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={mode === "edit" ? (initialApp?.name || "Web-app bewerken") : "Web-app toevoegen"}
      maxWidth={560}
    >
      <form className="m3-settings-list" onSubmit={handleSubmit}>
        <SettingsSection title="Voorbeeld">
          <div className="m3-row store-preview-m3-row">
            <span className="store-m3-icon">
              <StoreAppIcon app={previewApp} />
            </span>
            <div className="m3-row-text">
              <span className="m3-row-title">{previewApp.name}</span>
              <span className="m3-row-subtitle">
                {previewUrl ? getHostname(previewUrl) : "Vul hieronder een website-URL in"}
              </span>
            </div>
          </div>
        </SettingsSection>

        <SettingsSection title="Web-app">
          <SettingsRow title="Website URL" stacked>
            <input
              type="text"
              style={SHEET_INPUT_STYLE}
              placeholder="https://open.spotify.com of http://192.168.1.20:3000"
              value={urlInput}
              onChange={(e) => {
                setUrlInput(e.target.value);
                setFormError("");
              }}
              autoComplete="off"
              spellCheck={false}
              autoFocus
            />
          </SettingsRow>

          <SettingsRow title="Naam" stacked>
            <input
              type="text"
              style={SHEET_INPUT_STYLE}
              placeholder={autoName}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
            />
          </SettingsRow>

          <SettingsRow title="Categorie" stacked>
            <ChipGroup
              options={STORE_CATEGORIES}
              value={categoryInput}
              onChange={setCategoryInput}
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
              disabled={!urlInput.trim()}
            >
              {mode === "edit" ? "Opslaan" : "Toevoegen"}
            </button>
            <button
              type="button"
              className="m3-row-action-btn store-secondary-btn"
              onClick={onClose}
            >
              Annuleren
            </button>
          </div>
          {mode === "edit" && onDelete && initialApp && (
            <button
              type="button"
              className="m3-row-action-btn store-danger-btn"
              onClick={() => {
                onClose?.();
                onDelete(initialApp.id);
              }}
            >
              Verwijderen
            </button>
          )}
        </div>
      </form>
    </BottomSheet>
  );
}

export function StoreSidebar({
  activeTab,
  onSelectTab,
  installedCount = 0,
  customApps = [],
}) {
  const totalInstalled = installedCount + customApps.length;

  return (
    <nav className="settings-sidebar m3-sidebar">
      <div className="m3-sidebar-group">
        {STORE_CATEGORIES.map((cat) => {
          const catCount =
            STORE_APPS.filter((a) => a.category === cat.id).length +
            customApps.filter((a) => a.category === cat.id).length;
          return (
            <button
              key={cat.id}
              type="button"
              className={`m3-sidebar-card ${activeTab === cat.id ? "active" : ""}`}
              onClick={() => onSelectTab(cat.id)}
            >
              <span className={`m3-sidebar-icon ${cat.badge}`} aria-hidden="true">
                <span className="material-symbols-rounded">{cat.icon}</span>
              </span>
              <span className="m3-sidebar-text">
                <span className="m3-sidebar-title">{cat.label}</span>
                <span className="m3-sidebar-subtitle">
                  {catCount === 1 ? "1 app" : `${catCount} apps`}
                </span>
              </span>
            </button>
          );
        })}

        <button
          type="button"
          className={`m3-sidebar-card ${activeTab === "geinstalleerd" ? "active" : ""}`}
          onClick={() => onSelectTab("geinstalleerd")}
        >
          <span className="m3-sidebar-icon badge-gray" aria-hidden="true">
            <span className="material-symbols-rounded">download_done</span>
          </span>
          <span className="m3-sidebar-text">
            <span className="m3-sidebar-title">Geïnstalleerd</span>
            <span className="m3-sidebar-subtitle">
              {totalInstalled === 1 ? "1 app" : `${totalInstalled} apps`}
            </span>
          </span>
        </button>
      </div>
    </nav>
  );
}

export function StoreContent({
  activeTab,
  installedApps = [],
  customApps = [],
  onInstallApp,
  onUninstallApp,
  onAddCustomApp,
  onUpdateCustomApp,
  onDeleteCustomApp,
  onOpenApp,
}) {
  const [installingIds, setInstallingIds] = useState(() => new Set());
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingApp, setEditingApp] = useState(null);

  const timersRef = useRef([]);
  useEffect(() => {
    return () => {
      timersRef.current.forEach((t) => clearTimeout(t));
      timersRef.current = [];
    };
  }, []);

  const installedSet = useMemo(() => new Set(installedApps), [installedApps]);

  const builtinEntries = useMemo(
    () =>
      STORE_APPS.map((a) => ({
        ...a,
        isCustom: false,
        isInstalled: installedSet.has(a.id),
      })),
    [installedSet]
  );

  const customEntries = useMemo(
    () =>
      customApps.map((a) => ({
        ...a,
        description: getHostname(a.url) || a.url,
        page: `custom:${a.id}`,
        isCustom: true,
        isInstalled: true,
      })),
    [customApps]
  );

  const currentCat = CATEGORY_MAP[activeTab] || null;
  const isInstalledView = activeTab === "geinstalleerd";

  const sections = useMemo(() => {
    if (isInstalledView) {
      const items = [
        ...builtinEntries.filter((e) => e.isInstalled),
        ...customEntries,
      ];
      return items.length > 0 ? [{ title: "Jouw apps", items }] : [];
    }
    const catBuiltins = builtinEntries.filter((e) => e.category === activeTab);
    const catCustoms = customEntries.filter((e) => e.category === activeTab);
    const out = [];
    if (catBuiltins.length > 0) {
      out.push({ title: "Beschikbare apps", items: catBuiltins });
    }
    if (catCustoms.length > 0) {
      out.push({ title: "Eigen web-apps", items: catCustoms });
    }
    return out;
  }, [activeTab, isInstalledView, builtinEntries, customEntries]);

  function openAddSheet() {
    setEditingApp(null);
    setSheetOpen(true);
  }

  function openEditSheet(app) {
    setEditingApp(app);
    setSheetOpen(true);
  }

  function handleTriggerInstall(appId) {
    if (installingIds.has(appId)) return;
    setInstallingIds((prev) => {
      const next = new Set(prev);
      next.add(appId);
      return next;
    });
    const timer = setTimeout(() => {
      onInstallApp?.(appId);
      setInstallingIds((prev) => {
        const next = new Set(prev);
        next.delete(appId);
        return next;
      });
    }, 320);
    timersRef.current.push(timer);
  }

  const title = isInstalledView
    ? "Geïnstalleerd"
    : currentCat?.label || "Store";

  function renderAppRow(app) {
    const isInstalling = installingIds.has(app.id);
    return (
      <div key={app.id} className="m3-row store-m3-row">
        <div className="store-m3-lead">
          <span className="store-m3-icon">
            <StoreAppIcon app={app} />
          </span>
          <div className="m3-row-text">
            <span className="m3-row-title">{app.name}</span>
            <span className="m3-row-subtitle">{app.description}</span>
          </div>
        </div>

        <div className="m3-row-End store-m3-actions">
          {app.isInstalled ? (
            <>
              <button
                type="button"
                className="m3-row-action-btn"
                onClick={() => onOpenApp?.(app)}
              >
                Openen
              </button>
              {app.isCustom && (
                <button
                  type="button"
                  className="store-icon-action"
                  title="Bewerken"
                  aria-label={`${app.name} bewerken`}
                  onClick={() => openEditSheet(app)}
                >
                  <span className="material-symbols-rounded" aria-hidden="true">
                    edit
                  </span>
                </button>
              )}
              <button
                type="button"
                className="store-icon-action is-danger"
                title="Verwijderen"
                aria-label={`${app.name} verwijderen`}
                onClick={() =>
                  app.isCustom
                    ? onDeleteCustomApp?.(app.id)
                    : onUninstallApp?.(app.id)
                }
              >
                <span className="material-symbols-rounded" aria-hidden="true">
                  delete
                </span>
              </button>
            </>
          ) : (
            <button
              type="button"
              className="m3-row-action-btn store-install-btn"
              disabled={isInstalling}
              onClick={() => handleTriggerInstall(app.id)}
            >
              {isInstalling ? "Installeren..." : "Installeren"}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="editor-panel">
      <div className="editor-header">
        <h2>{title}</h2>
        <button
          type="button"
          className="m3-row-action-btn store-header-add-btn"
          onClick={openAddSheet}
        >
          <span className="material-symbols-rounded" aria-hidden="true">
            add
          </span>
          <span>Web-app toevoegen</span>
        </button>
      </div>

      <div className="m3-settings-list store-settings-list">
        {sections.length === 0 ? (
          <SettingsSection title={isInstalledView ? "Jouw apps" : title}>
            <SettingsRow
              title={isInstalledView ? "Nog geen apps geïnstalleerd" : "Nog geen apps"}
              subtitle={
                isInstalledView
                  ? "Kies een categorie links om apps te installeren of voeg zelf een URL toe"
                  : "Voeg eenvoudig een website toe via een URL"
              }
            >
              <button
                type="button"
                className="m3-row-action-btn"
                onClick={openAddSheet}
              >
                Toevoegen
              </button>
            </SettingsRow>
          </SettingsSection>
        ) : (
          sections.map((section) => (
            <SettingsSection key={section.title} title={section.title}>
              {section.items.map(renderAppRow)}
            </SettingsSection>
          ))
        )}
      </div>

      <WebAppFormSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        mode={editingApp ? "edit" : "add"}
        initialApp={editingApp}
        defaultCategory={currentCat ? currentCat.id : "nieuws"}
        onSave={(data) => {
          if (editingApp) onUpdateCustomApp?.(editingApp.id, data);
          else onAddCustomApp?.(data);
        }}
        onDelete={onDeleteCustomApp}
      />
    </div>
  );
}
