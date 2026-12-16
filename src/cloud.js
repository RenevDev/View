const MODE_KEY = "wachtwijs_app_mode_v1";
const DEVICE_KEY = "wachtwijs_device_auth_v1";
const EDITOR_TOKEN_KEY = "wachtwijs_editor_token_v1";

export function isEditorHost() {
  if (typeof window === "undefined") return false;
  const host = (window.location.hostname || "").toLowerCase();
  const path = (window.location.pathname || "").toLowerCase();
  return (
    host.startsWith("editor.") ||
    host.startsWith("editor-") ||
    path === "/editor" ||
    path.startsWith("/editor/")
  );
}

export function isInstallHost() {
  if (typeof window === "undefined") return false;
  const host = (window.location.hostname || "").toLowerCase();
  return host.startsWith("install.");
}

function isTauriRuntime() {
  if (typeof window === "undefined") return false;
  const host = (window.location.hostname || "").toLowerCase();
  return (
    Boolean(window.__TAURI_INTERNALS__) ||
    window.location.protocol === "tauri:" ||
    host === "tauri.localhost"
  );
}

export function getApiBase() {
  return "";
}

export function getAppMode() {
  try {
    const saved = localStorage.getItem(MODE_KEY);
    if (saved) return saved;
  } catch {
    // negeer
  }
  if (
    typeof window !== "undefined" &&
    (window.__WACHTWIJS_DEFAULT_MODE__ === "player" ||
      window.__WACHTWIJS_DEFAULT_MODE__ === "full")
  ) {
    return window.__WACHTWIJS_DEFAULT_MODE__;
  }
  return isTauriRuntime() ? "player" : "full";
}

export function setAppMode(mode) {
  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch {
    // negeer
  }
}

export function getDeviceAuth() {
  try {
    const raw = localStorage.getItem(DEVICE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setDeviceAuth(auth) {
  try {
    localStorage.setItem(DEVICE_KEY, JSON.stringify(auth));
  } catch {
    // negeer
  }
}

export function clearDeviceAuth() {
  try {
    localStorage.removeItem(DEVICE_KEY);
  } catch {
    // negeer
  }
}

export function getEditorToken() {
  try {
    return localStorage.getItem(EDITOR_TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

export function setEditorToken(token) {
  try {
    if (token) localStorage.setItem(EDITOR_TOKEN_KEY, token);
    else localStorage.removeItem(EDITOR_TOKEN_KEY);
  } catch {
    // negeer
  }
}

export async function apiFetch(path, options = {}) {
  const base = getApiBase();
  const res = await fetch(`${base}${path}`, {
    cache: "no-store",
    ...options,
    headers: {
      "content-type": "application/json",
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return data;
}
