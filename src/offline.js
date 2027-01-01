import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

export const APP_VERSION = "0.0.6";
export const ONLINE_ORIGIN = "https://online.wachtwijs.app";

const KEY_VERSION = "wachtwijs_offline_version";
const KEY_BUILD_ID = "wachtwijs_offline_build_id";
const CACHE_PREFIX = "wachtwijs-offline-";

export function isTauriEnv() {
  return Boolean(typeof window !== "undefined" && window.__TAURI__?.core);
}

export async function getTauriAppVersion() {
  if (!isTauriEnv()) return APP_VERSION;
  try {
    const version = await invoke("get_app_version");
    return version ? String(version) : APP_VERSION;
  } catch {
    return APP_VERSION;
  }
}

export async function checkForGitHubUpdate() {
  if (!isTauriEnv()) {
    return { ok: false, error: "Alleen beschikbaar in de desktop-app" };
  }
  try {
    const res = await invoke("check_github_update");
    return {
      ok: true,
      available: Boolean(res?.available),
      currentVersion: String(res?.currentVersion || APP_VERSION),
      version: res?.version || null,
      notes: res?.notes || "",
      date: res?.date || null,
      prerelease: Boolean(res?.prerelease),
      releaseUrl: res?.releaseUrl || null,
    };
  } catch (err) {
    return { ok: false, error: String(err?.message || err || "Onbekende fout") };
  }
}

export async function installGitHubUpdate(onProgress) {
  let unlisten = null;
  try {
    if (typeof onProgress === "function") {
      try {
        unlisten = await listen("updater-progress", (e) => {
          onProgress(e.payload || {});
        });
      } catch {
        unlisten = null;
      }
    }
    await invoke("install_github_update");
  } finally {
    if (typeof unlisten === "function") {
      try {
        unlisten();
      } catch {}
    }
  }
}

export function getOfflineState() {
  try {
    return {
      version: localStorage.getItem(KEY_VERSION) || "",
      buildId: localStorage.getItem(KEY_BUILD_ID) || "",
    };
  } catch {
    return { version: "", buildId: "" };
  }
}

export async function checkForOnlineUpdate() {
  const base = isTauriEnv() ? ONLINE_ORIGIN : "";
  try {
    const res = await fetch(`${base}/version.json?t=${Date.now()}`, {
      cache: "no-store",
    });
    if (!res.ok) {
      return { ok: false, error: `HTTP ${res.status}` };
    }
    const data = await res.json();
    const remoteVersion = String(data?.version || APP_VERSION);
    const remoteBuildId = String(data?.buildId || remoteVersion);
    const local = getOfflineState();
    const hasUpdate = Boolean(
      local.buildId && remoteBuildId && local.buildId !== remoteBuildId
    );
    return {
      ok: true,
      remoteVersion,
      remoteBuildId,
      files: Array.isArray(data?.files)
        ? data.files
        : ["/", "/index.html", "/assets/app.js", "/assets/app.css"],
      hasUpdate,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Netwerkfout" };
  }
}

export async function downloadOfflineBundle(onStatus) {
  onStatus?.("Versie controleren...");
  const check = await checkForOnlineUpdate();
  const buildId = check.ok ? check.remoteBuildId : APP_VERSION;
  const version = check.ok ? check.remoteVersion : APP_VERSION;
  const files = check.ok
    ? check.files
    : ["/", "/index.html", "/assets/app.js", "/assets/app.css"];

  if (isTauriEnv()) {
    onStatus?.("Bundel downloaden van online.wachtwijs.app...");
    const [jsRes, cssRes] = await Promise.all([
      fetch(`${ONLINE_ORIGIN}/assets/app.js?t=${Date.now()}`, {
        cache: "no-store",
      }),
      fetch(`${ONLINE_ORIGIN}/assets/app.css?t=${Date.now()}`, {
        cache: "no-store",
      }),
    ]);
    if (!jsRes.ok || !cssRes.ok) {
      throw new Error(
        `Download mislukt (JS ${jsRes.status}, CSS ${cssRes.status})`
      );
    }
    const [js, css] = await Promise.all([jsRes.text(), cssRes.text()]);
    onStatus?.("Lokaal opslaan...");
    await invoke("save_remote_bundle", { js, css, buildId });
    try {
      localStorage.setItem(KEY_VERSION, version);
      localStorage.setItem(KEY_BUILD_ID, buildId);
    } catch {}
    return { version, buildId };
  }

  if (!("caches" in window)) {
    throw new Error("Browser ondersteunt geen offline cache.");
  }

  onStatus?.("Bestanden offline opslaan...");
  const cacheName = `${CACHE_PREFIX}${buildId}`;
  const cache = await caches.open(cacheName);
  await Promise.all(
    files.map(async (url) => {
      const res = await fetch(`${url}?t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`Fout bij ${url}: HTTP ${res.status}`);
      await cache.put(url, res);
    })
  );

  const keys = await caches.keys();
  await Promise.all(
    keys
      .filter((k) => k.startsWith(CACHE_PREFIX) && k !== cacheName)
      .map((k) => caches.delete(k))
  );

  try {
    localStorage.setItem(KEY_VERSION, version);
    localStorage.setItem(KEY_BUILD_ID, buildId);
  } catch {}

  if (navigator.serviceWorker?.controller) {
    navigator.serviceWorker.controller.postMessage({
      type: "CACHE_UPDATED",
      cacheName,
    });
  }

  return { version, buildId };
}
