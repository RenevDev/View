export interface Env {
  ASSETS: Fetcher;
  wachtwijs_db: D1Database;
  wachtwijs_media: R2Bucket;
  UPSTREAM_OWNER?: string;
  UPSTREAM_REPO?: string;
  PIXABAY_API_KEY?: string;
}

const APP_VERSION = "1.0.0";

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "content-type, authorization",
  "access-control-allow-methods": "GET, POST, PUT, DELETE, OPTIONS",
};

const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

let schemaEnsured = false;
async function ensureSchema(env: Env): Promise<void> {
  if (schemaEnsured) return;
  await env.wachtwijs_db.batch([
    env.wachtwijs_db.prepare(
      "CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, created_at INTEGER NOT NULL)"
    ),
    env.wachtwijs_db.prepare(
      "CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL)"
    ),
    env.wachtwijs_db.prepare(
      "CREATE TABLE IF NOT EXISTS login_attempts (ip TEXT PRIMARY KEY, attempts INTEGER NOT NULL DEFAULT 0, locked_until INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT 0)"
    ),
    env.wachtwijs_db.prepare(
      "CREATE TABLE IF NOT EXISTS app_config (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at INTEGER NOT NULL)"
    ),
  ]);
  schemaEnsured = true;
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

function randomHex(bytes = 24): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function hashPassword(password: string, saltHex?: string): Promise<string> {
  const salt = saltHex || randomHex(16);
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: enc.encode(salt),
      iterations: 100000,
      hash: "SHA-256",
    },
    key,
    256
  );
  const hashHex = Array.from(new Uint8Array(bits), (b) =>
    b.toString(16).padStart(2, "0")
  ).join("");
  return `${salt}:${hashHex}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt] = stored.split(":");
  if (!salt) return false;
  const computed = await hashPassword(password, salt);
  return constantTimeEqual(computed, stored);
}

function getClientIp(request: Request): string {
  return (
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

async function ensureRateLimitTable(env: Env) {
  await env.wachtwijs_db
    .prepare(
      "CREATE TABLE IF NOT EXISTS login_attempts (ip TEXT PRIMARY KEY, attempts INTEGER NOT NULL DEFAULT 0, locked_until INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT 0)"
    )
    .run();
}

async function checkLoginRateLimit(env: Env, ip: string): Promise<number> {
  await ensureRateLimitTable(env);
  const row = await env.wachtwijs_db
    .prepare("SELECT attempts, locked_until FROM login_attempts WHERE ip = ?")
    .bind(ip)
    .first<{ attempts: number; locked_until: number }>();
  if (!row) return 0;
  const now = Date.now();
  if (row.locked_until > now) {
    return row.locked_until - now;
  }
  return 0;
}

async function recordFailedLogin(env: Env, ip: string): Promise<void> {
  await ensureRateLimitTable(env);
  const now = Date.now();
  const row = await env.wachtwijs_db
    .prepare("SELECT attempts, locked_until FROM login_attempts WHERE ip = ?")
    .bind(ip)
    .first<{ attempts: number; locked_until: number }>();

  const prevAttempts = row && row.locked_until <= now ? row.attempts : 0;
  const nextAttempts = prevAttempts + 1;
  const lockedUntil = nextAttempts >= MAX_LOGIN_ATTEMPTS ? now + LOCKOUT_MS : 0;

  await env.wachtwijs_db
    .prepare(
      "INSERT INTO login_attempts (ip, attempts, locked_until, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(ip) DO UPDATE SET attempts = excluded.attempts, locked_until = excluded.locked_until, updated_at = excluded.updated_at"
    )
    .bind(ip, nextAttempts, lockedUntil, now)
    .run();
}

async function clearLoginRateLimit(env: Env, ip: string): Promise<void> {
  await ensureRateLimitTable(env);
  await env.wachtwijs_db.prepare("DELETE FROM login_attempts WHERE ip = ?").bind(ip).run();
}

async function ensureAppConfigTable(env: Env) {
  await env.wachtwijs_db
    .prepare(
      "CREATE TABLE IF NOT EXISTS app_config (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at INTEGER NOT NULL)"
    )
    .run();
}

async function getAppConfig(env: Env): Promise<Record<string, string>> {
  await ensureAppConfigTable(env);
  const rows = await env.wachtwijs_db
    .prepare("SELECT key, value FROM app_config")
    .all<{ key: string; value: string }>();
  const out: Record<string, string> = {};
  for (const r of rows.results || []) {
    out[r.key] = r.value;
  }
  return out;
}

async function setAppConfig(env: Env, entries: Record<string, string>) {
  await ensureAppConfigTable(env);
  const now = Date.now();
  for (const [k, v] of Object.entries(entries)) {
    const clean = (v || "").trim();
    if (!clean) continue;
    await env.wachtwijs_db
      .prepare(
        "INSERT INTO app_config (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at"
      )
      .bind(k, clean, now)
      .run();
  }
}

async function checkForkUpdateStatus(env: Env) {
  const cfg = await getAppConfig(env);
  const owner = (cfg.githubOwner || "").trim();
  const repo = (cfg.githubRepo || "").trim();
  const token = (cfg.githubToken || "").trim();
  if (!owner || !repo || !token) {
    return { configured: false, updateAvailable: false, aheadBy: 0, version: APP_VERSION };
  }
  const upstreamOwner = (env.UPSTREAM_OWNER || "RenevDev").trim();
  const res = await fetch(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/compare/${encodeURIComponent(owner)}:main...${encodeURIComponent(upstreamOwner)}:main`,
    {
      headers: {
        authorization: `Bearer ${token}`,
        accept: "application/vnd.github+json",
        "user-agent": "WachtWijs-Updater",
      },
    }
  );
  if (!res.ok) {
    return { configured: true, updateAvailable: false, aheadBy: 0, error: `GitHub HTTP ${res.status}`, version: APP_VERSION };
  }
  const data = (await res.json()) as { ahead_by?: number; status?: string };
  const aheadBy = Number(data.ahead_by || 0);
  return {
    configured: true,
    updateAvailable: aheadBy > 0,
    aheadBy,
    status: data.status || "",
    version: APP_VERSION,
  };
}

async function syncForkWithUpstream(env: Env) {
  const cfg = await getAppConfig(env);
  const owner = (cfg.githubOwner || "").trim();
  const repo = (cfg.githubRepo || "").trim();
  const token = (cfg.githubToken || "").trim();
  if (!owner || !repo || !token) {
    return { ok: false, status: 400, error: "GitHub-configuratie ontbreekt." };
  }

  const dispatchRes = await fetch(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/actions/workflows/sync-upstream.yml/dispatches`,
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        accept: "application/vnd.github+json",
        "content-type": "application/json",
        "user-agent": "WachtWijs-Updater",
      },
      body: JSON.stringify({ ref: "main" }),
    }
  );
  if (dispatchRes.ok) {
    return {
      ok: true,
      status: 200,
      message: "Update-workflow gestart! Cloudflare Workers rolt de update over ~1 minuut uit.",
    };
  }

  const res = await fetch(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/merge-upstream`,
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        accept: "application/vnd.github+json",
        "content-type": "application/json",
        "user-agent": "WachtWijs-Updater",
      },
      body: JSON.stringify({ branch: "main" }),
    }
  );
  const data = (await res.json().catch(() => ({}))) as { message?: string };
  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      error: data.message || `GitHub merge-upstream mislukt (HTTP ${res.status})`,
    };
  }
  return {
    ok: true,
    status: 200,
    message: data.message || "Fork bijgewerkt! Cloudflare Workers rolt de update nu uit.",
  };
}

async function getSessionUser(request: Request, env: Env) {
  const auth = request.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token) return null;
  const now = Date.now();
  const row = await env.wachtwijs_db
    .prepare(
      "SELECT u.id, u.email FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires_at > ?"
    )
    .bind(token, now)
    .first<{ id: string; email: string }>();
  return row ? { ...row, token } : null;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;

    if (request.method === "OPTIONS" && path.startsWith("/api/")) {
      return new Response(null, { status: 204, headers: JSON_HEADERS });
    }

    if (path.startsWith("/api/")) {
      try {
        await ensureSchema(env);
        if (path === "/api/image-proxy" && request.method === "GET") {
          const target = (url.searchParams.get("url") || "").trim();
          if (!target.startsWith("https://")) {
            return new Response("Bad URL", { status: 400 });
          }
          const imgRes = await fetch(target, {
            headers: {
              "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
              Accept: "image/*,*/*;q=0.8",
            },
          });
          if (!imgRes.ok) {
            return new Response("Fetch failed", { status: 502 });
          }
          const ct = imgRes.headers.get("content-type") || "image/jpeg";
          return new Response(imgRes.body, {
            status: 200,
            headers: {
              "content-type": ct,
              "cache-control": "public, max-age=86400",
              "access-control-allow-origin": "*",
            },
          });
        }

        if (path === "/api/pixabay-search" && request.method === "GET") {
          const key = (env.PIXABAY_API_KEY || "").trim();
          if (!key) {
            return json({ error: "Pixabay is niet geconfigureerd.", results: [] }, 400);
          }
          const q = (url.searchParams.get("q") || "").trim();
          if (!q) return json({ results: [] }, 200);
          const apiRes = await fetch(
            `https://pixabay.com/api/?key=${encodeURIComponent(key)}&q=${encodeURIComponent(q)}&image_type=photo&lang=nl&safesearch=true&per_page=24`
          );
          if (!apiRes.ok) {
            return json({ error: "Zoeken mislukt", results: [] }, 502);
          }
          const data: any = await apiRes.json();
          const results = Array.isArray(data?.hits)
            ? data.hits
                .map((h: any) => ({
                  id: String(h.id),
                  url: String(h.largeImageURL || h.webformatURL || ""),
                  thumbnail: String(h.webformatURL || h.previewURL || ""),
                  title: String(h.tags || ""),
                  user: String(h.user || ""),
                }))
                .filter((r: any) => r.url)
            : [];
          return json({ results }, 200);
        }

        // --- AUTH (FIRST-TIME SETUP + PASSWORD + RATE LIMIT) ---
        if (path === "/api/auth/setup-status" && request.method === "GET") {
          const row = await env.wachtwijs_db
            .prepare("SELECT COUNT(*) AS cnt FROM users")
            .first<{ cnt: number }>();
          return json({ needsSetup: Number(row?.cnt || 0) === 0 });
        }

        if (path === "/api/auth/setup" && request.method === "POST") {
          const row = await env.wachtwijs_db
            .prepare("SELECT COUNT(*) AS cnt FROM users")
            .first<{ cnt: number }>();
          if (Number(row?.cnt || 0) > 0) {
            return json({ error: "Er is al een beheerder ingesteld." }, 403);
          }
          const body = (await request.json()) as {
            email?: string;
            password?: string;
            githubOwner?: string;
            githubRepo?: string;
            githubToken?: string;
            editorDomain?: string;
            playerDomain?: string;
          };
          const email = (body.email || "").trim().toLowerCase();
          const password = body.password || "";
          if (!email || !email.includes("@")) {
            return json({ error: "Vul een geldig e-mailadres in." }, 400);
          }
          if (password.length < 8) {
            return json({ error: "Wachtwoord moet minimaal 8 tekens bevatten." }, 400);
          }

          const userId = crypto.randomUUID();
          const pwHash = await hashPassword(password);
          const now = Date.now();
          await env.wachtwijs_db
            .prepare("INSERT INTO users (id, email, password_hash, created_at) VALUES (?, ?, ?, ?)")
            .bind(userId, email, pwHash, now)
            .run();

          const cleanDomain = (v?: string) =>
            (v || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
          const editorDom = cleanDomain(body.editorDomain);
          const playerDom = cleanDomain(body.playerDomain);

          if (body.githubOwner || body.githubRepo || body.githubToken || editorDom || playerDom) {
            await setAppConfig(env, {
              githubOwner: body.githubOwner || "",
              githubRepo: body.githubRepo || "",
              githubToken: body.githubToken || "",
              editorDomain: editorDom,
              playerDomain: playerDom,
            });
          }

          const token = randomHex(32);
          await env.wachtwijs_db
            .prepare("INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)")
            .bind(token, userId, now, now + 30 * 24 * 60 * 60 * 1000)
            .run();

          return json({ token, user: { id: userId, email } });
        }

        if (path === "/api/auth/login" && request.method === "POST") {
          const ip = getClientIp(request);
          const remainingMs = await checkLoginRateLimit(env, ip);
          if (remainingMs > 0) {
            const mins = Math.max(1, Math.ceil(remainingMs / 60000));
            return json(
              { error: `Te veel mislukte pogingen. Probeer het over ${mins} minuten opnieuw.` },
              429
            );
          }

          const body = (await request.json()) as { email?: string; password?: string };
          const email = (body.email || "").trim().toLowerCase();
          const password = body.password || "";
          const user = await env.wachtwijs_db
            .prepare("SELECT id, email, password_hash FROM users WHERE email = ?")
            .bind(email)
            .first<{ id: string; email: string; password_hash: string }>();

          if (!user || !(await verifyPassword(password, user.password_hash))) {
            await recordFailedLogin(env, ip);
            return json({ error: "Onjuist e-mailadres of wachtwoord." }, 401);
          }

          await clearLoginRateLimit(env, ip);
          const now = Date.now();
          const token = randomHex(32);
          await env.wachtwijs_db
            .prepare("INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)")
            .bind(token, user.id, now, now + 30 * 24 * 60 * 60 * 1000)
            .run();

          return json({ token, user: { id: user.id, email: user.email } });
        }

        if (path === "/api/auth/me" && request.method === "GET") {
          const user = await getSessionUser(request, env);
          if (!user) return json({ error: "Niet ingelogd" }, 401);
          return json({ user: { id: user.id, email: user.email } });
        }

        if (path === "/api/auth/logout" && request.method === "POST") {
          const user = await getSessionUser(request, env);
          if (user) {
            await env.wachtwijs_db
              .prepare("DELETE FROM sessions WHERE token = ?")
              .bind(user.token)
              .run();
          }
          return json({ ok: true });
        }

        // --- SINGLE PRESENTATION (1 EDITOR, 1 PLAYER) ---
        if (path === "/api/presentation" && request.method === "GET") {
          const since = Number(url.searchParams.get("since") || "0");
          const obj = await env.wachtwijs_media.get("presentation.ww.json");
          if (!obj) {
            return json({ changed: false, updatedAt: 0 });
          }
          const updatedAt = obj.uploaded ? obj.uploaded.getTime() : Date.now();
          if (since > 0 && updatedAt <= since) {
            return json({ changed: false, updatedAt });
          }
          const ww = await obj.json();
          return json({ changed: true, updatedAt, ww });
        }

        if (path === "/api/editor/presentation" && request.method === "GET") {
          const user = await getSessionUser(request, env);
          if (!user) return json({ error: "Niet ingelogd" }, 401);
          const obj = await env.wachtwijs_media.get("presentation.ww.json");
          if (!obj) return json({ ww: null, updatedAt: 0 });
          const updatedAt = obj.uploaded ? obj.uploaded.getTime() : Date.now();
          const ww = await obj.json();
          return json({ ww, updatedAt });
        }

        if (path === "/api/editor/presentation" && request.method === "PUT") {
          const user = await getSessionUser(request, env);
          if (!user) return json({ error: "Niet ingelogd" }, 401);
          const body = await request.json();
          await env.wachtwijs_media.put("presentation.ww.json", JSON.stringify(body), {
            httpMetadata: { contentType: "application/json" },
          });
          return json({ ok: true, updatedAt: Date.now() });
        }

        // --- VERSION & GITHUB FORK UPDATER ---
        if (path === "/api/setup/check-domains" && request.method === "GET") {
          const host = url.hostname.toLowerCase();
          if (host === "localhost" || host === "127.0.0.1" || host.endsWith(".workers.dev")) {
            return json({
              mode: "path",
              baseDomain: host,
              domains: {
                editor: { host: `${url.origin}/editor`, ok: true },
                player: { host: `${url.origin}/player`, ok: true },
                qr: { host: `${url.origin}/qr`, ok: true },
              },
            });
          }
          const baseDomain = host.replace(/^(editor|player|qr|online)\./, "");
          const checkSub = async (sub: string) => {
            const targetHost = `${sub}.${baseDomain}`;
            try {
              const r = await fetch(`https://${targetHost}/api/version`, {
                signal: AbortSignal.timeout(3000),
              });
              return { host: targetHost, ok: r.ok };
            } catch {
              return { host: targetHost, ok: false };
            }
          };
          const [editor, player, qr] = await Promise.all([
            checkSub("editor"),
            checkSub("player"),
            checkSub("qr"),
          ]);
          return json({
            mode: "subdomain",
            baseDomain,
            domains: { editor, player, qr },
          });
        }

        if (path === "/api/version" && request.method === "GET") {
          const cfg = await getAppConfig(env);
          return json({
            version: APP_VERSION,
            pixabayEnabled: Boolean((env.PIXABAY_API_KEY || "").trim()),
            editorDomain: cfg.editorDomain || "",
            playerDomain: cfg.playerDomain || "",
            qrDomain: cfg.qrDomain || "",
          });
        }

        if (path === "/api/editor/domains" && request.method === "PUT") {
          const user = await getSessionUser(request, env);
          if (!user) return json({ error: "Niet ingelogd" }, 401);
          const body = (await request.json()) as {
            editorDomain?: string;
            playerDomain?: string;
            qrDomain?: string;
          };
          const clean = (v?: string) =>
            (v || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
          const pairs: Array<[string, string]> = [
            ["editorDomain", clean(body.editorDomain)],
            ["playerDomain", clean(body.playerDomain)],
            ["qrDomain", clean(body.qrDomain)],
          ];
          await ensureAppConfigTable(env);
          const now = Date.now();
          for (const [k, v] of pairs) {
            if (v) {
              await env.wachtwijs_db
                .prepare(
                  "INSERT INTO app_config (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at"
                )
                .bind(k, v, now)
                .run();
            } else {
              await env.wachtwijs_db.prepare("DELETE FROM app_config WHERE key = ?").bind(k).run();
            }
          }
          return json({
            ok: true,
            editorDomain: pairs[0][1],
            playerDomain: pairs[1][1],
            qrDomain: pairs[2][1],
          });
        }

        if (path === "/api/update/status" && request.method === "GET") {
          const user = await getSessionUser(request, env);
          if (!user) return json({ error: "Niet ingelogd" }, 401);
          const status = await checkForkUpdateStatus(env);
          return json(status);
        }

        if (path === "/api/update/sync" && request.method === "POST") {
          const user = await getSessionUser(request, env);
          if (!user) return json({ error: "Niet ingelogd" }, 401);
          const res = await syncForkWithUpstream(env);
          return json(res.ok ? { ok: true, message: res.message } : { error: res.error }, res.status);
        }

        return json({ error: "Endpoint niet gevonden" }, 404);
      } catch (err) {
        return json({ error: (err as Error)?.message || "Serverfout" }, 500);
      }
    }

    const assetRes = await env.ASSETS.fetch(request);
    if (assetRes.status === 404 && request.method === "GET" && !path.includes(".")) {
      return env.ASSETS.fetch(new Request(new URL("/", url.origin), request));
    }
    return assetRes;
  },

  async scheduled(_event: ScheduledEvent, env: Env): Promise<void> {
    try {
      await ensureSchema(env);
      const status = await checkForkUpdateStatus(env);
      if (status.configured && status.updateAvailable) {
        await syncForkWithUpstream(env);
      }
    } catch {}
  },
};
