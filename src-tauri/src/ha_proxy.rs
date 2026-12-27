use bytes::Bytes;
use futures_util::TryStreamExt;
use http_body_util::{combinators::BoxBody, BodyExt, Full, StreamBody};
use hyper::body::{Frame, Incoming};
use hyper::header::{HeaderName, HeaderValue};
use hyper::server::conn::http1;
use hyper::service::service_fn;
use hyper::{Request, Response, StatusCode};
use hyper_util::rt::TokioIo;
use serde::Serialize;
use std::convert::Infallible;
use std::sync::Arc;
use std::time::Duration;
use tokio::io::{AsyncRead, AsyncReadExt, AsyncWrite, AsyncWriteExt};
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::{Mutex, RwLock};
use url::Url;

type ProxyBody = BoxBody<Bytes, std::io::Error>;

const HA_PREFERRED_PORT: u16 = 41823;
const WEB_PREFERRED_PORT: u16 = 41824;

#[derive(Clone, Debug)]
struct HaUpstreamConfig {
    origin: String,
    host_header: String,
    host: String,
    port: u16,
    is_tls: bool,
    token: String,
    inject_ha_auth: bool,
}

struct ProxySlot {
    config: Arc<RwLock<Option<HaUpstreamConfig>>>,
    port: Arc<Mutex<Option<u16>>>,
    preferred_port: u16,
}

impl ProxySlot {
    fn new(preferred_port: u16) -> Self {
        Self {
            config: Arc::new(RwLock::new(None)),
            port: Arc::new(Mutex::new(None)),
            preferred_port,
        }
    }
}

pub struct HaProxyState {
    ha: ProxySlot,
    web: ProxySlot,
    client: reqwest::Client,
}

impl HaProxyState {
    pub fn new() -> Self {
        let client = reqwest::Client::builder()
            .danger_accept_invalid_certs(true)
            .redirect(reqwest::redirect::Policy::none())
            .connect_timeout(Duration::from_secs(10))
            .build()
            .unwrap_or_else(|_| reqwest::Client::new());
        Self {
            ha: ProxySlot::new(HA_PREFERRED_PORT),
            web: ProxySlot::new(WEB_PREFERRED_PORT),
            client,
        }
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HaProxyInfo {
    proxy_origin: String,
    iframe_url: String,
    normalized_origin: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HaTestResult {
    ok: bool,
    status: u16,
    authenticated: bool,
    location_name: Option<String>,
    version: Option<String>,
    normalized_origin: String,
    message: String,
}

fn normalize_ha_url(
    raw: &str,
    token: &str,
    inject_ha_auth: bool,
) -> Result<(HaUpstreamConfig, String), String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err("Vul eerst een geldige Home Assistant URL in.".to_string());
    }
    let with_scheme = if trimmed.starts_with("http://") || trimmed.starts_with("https://") {
        trimmed.to_string()
    } else {
        format!("http://{}", trimmed)
    };
    let parsed = Url::parse(&with_scheme)
        .map_err(|_| "Ongeldige URL. Gebruik bijvoorbeeld http://homeassistant.local:8123.".to_string())?;
    let scheme = parsed.scheme();
    if scheme != "http" && scheme != "https" {
        return Err("Alleen http:// en https:// URL's worden ondersteund.".to_string());
    }
    let host = parsed
        .host_str()
        .ok_or_else(|| "De opgegeven URL bevat geen hostnaam of IP-adres.".to_string())?
        .to_string();
    let is_tls = scheme == "https";
    let default_port = if is_tls { 443 } else { 80 };
    let port = parsed.port().unwrap_or(default_port);
    let host_header = match parsed.port() {
        Some(p) if p != default_port => format!("{}:{}", host, p),
        _ => host.clone(),
    };
    let origin = format!("{}://{}", scheme, host_header);

    let mut initial_path = if parsed.path().is_empty() {
        "/".to_string()
    } else {
        parsed.path().to_string()
    };
    if let Some(q) = parsed.query() {
        initial_path.push('?');
        initial_path.push_str(q);
    }
    if let Some(f) = parsed.fragment() {
        initial_path.push('#');
        initial_path.push_str(f);
    }

    Ok((
        HaUpstreamConfig {
            origin,
            host_header,
            host,
            port,
            is_tls,
            token: token.trim().to_string(),
            inject_ha_auth,
        },
        initial_path,
    ))
}

fn empty_or_text_response(status: StatusCode, text: &str) -> Response<ProxyBody> {
    Response::builder()
        .status(status)
        .header("content-type", "text/plain; charset=utf-8")
        .body(
            Full::new(Bytes::from(text.to_string()))
                .map_err(|never| match never {})
                .boxed(),
        )
        .unwrap()
}

fn is_websocket_upgrade(req: &Request<Incoming>) -> bool {
    req.headers()
        .get("upgrade")
        .and_then(|v| v.to_str().ok())
        .map(|s| s.eq_ignore_ascii_case("websocket"))
        .unwrap_or(false)
}

fn rewrite_set_cookie(raw: &str) -> String {
    let mut parts = Vec::new();
    for (idx, part) in raw.split(';').enumerate() {
        let p = part.trim();
        if idx == 0 {
            parts.push(p.to_string());
            continue;
        }
        let lower = p.to_ascii_lowercase();
        if lower == "secure" || lower.starts_with("domain=") {
            continue;
        }
        if lower == "samesite=none" {
            parts.push("SameSite=Lax".to_string());
            continue;
        }
        parts.push(p.to_string());
    }
    parts.join("; ")
}

fn rewrite_location(raw: &str, upstream_origin: &str, proxy_origin: &str) -> String {
    if let Some(rest) = raw.strip_prefix(upstream_origin) {
        format!("{}{}", proxy_origin, rest)
    } else {
        raw.to_string()
    }
}

fn build_token_injection_script(token: &str) -> String {
    let token_json = serde_json::to_string(token).unwrap_or_else(|_| "\"\"".to_string());
    format!(
        "<script>(function(){{try{{var t={};if(t){{localStorage.setItem(\"hassTokens\",JSON.stringify({{hassUrl:location.origin,clientId:location.origin+\"/\",expires:Date.now()+315360000000,refresh_token:\"\",access_token:t,token_type:\"Bearer\",expires_in:315360000}}));localStorage.setItem(\"renev_ha_injected\",\"1\");}}else if(localStorage.getItem(\"renev_ha_injected\")===\"1\"){{localStorage.removeItem(\"hassTokens\");localStorage.removeItem(\"renev_ha_injected\");}}}}catch(e){{}}}})();</script>",
        token_json
    )
}

fn inject_script_into_html(html_bytes: &[u8], token: &str) -> Bytes {
    let html = String::from_utf8_lossy(html_bytes);
    let script = build_token_injection_script(token);
    let lower = html.to_ascii_lowercase();
    if let Some(head_idx) = lower.find("<head") {
        if let Some(close_rel) = lower[head_idx..].find('>') {
            let insert_at = head_idx + close_rel + 1;
            let mut out = String::with_capacity(html.len() + script.len());
            out.push_str(&html[..insert_at]);
            out.push_str(&script);
            out.push_str(&html[insert_at..]);
            return Bytes::from(out);
        }
    }
    let mut out = String::with_capacity(html.len() + script.len());
    out.push_str(&script);
    out.push_str(&html);
    Bytes::from(out)
}

fn find_header_end(buf: &[u8]) -> Option<usize> {
    buf.windows(4).position(|w| w == b"\r\n\r\n").map(|p| p + 4)
}

async fn bridge_ws<S>(
    req: Request<Incoming>,
    mut upstream: S,
    leftover: Vec<u8>,
) where
    S: AsyncRead + AsyncWrite + Unpin + Send + 'static,
{
    match hyper::upgrade::on(req).await {
        Ok(upgraded) => {
            let mut client_io = TokioIo::new(upgraded);
            if !leftover.is_empty() {
                if client_io.write_all(&leftover).await.is_err() {
                    return;
                }
            }
            let _ = tokio::io::copy_bidirectional(&mut client_io, &mut upstream).await;
        }
        Err(_) => {}
    }
}

async fn read_ws_handshake_headers<S>(stream: &mut S) -> Result<(u16, Vec<(String, String)>, Vec<u8>), String>
where
    S: AsyncRead + Unpin,
{
    let mut buf = Vec::with_capacity(2048);
    let mut tmp = [0u8; 2048];
    let header_end = loop {
        if buf.len() > 32 * 1024 {
            return Err("WebSocket response headers te groot.".to_string());
        }
        let n = stream.read(&mut tmp).await.map_err(|e| e.to_string())?;
        if n == 0 {
            return Err("WebSocket verbinding voortijdig gesloten.".to_string());
        }
        buf.extend_from_slice(&tmp[..n]);
        if let Some(pos) = find_header_end(&buf) {
            break pos;
        }
    };

    let head = String::from_utf8_lossy(&buf[..header_end - 4]);
    let leftover = buf[header_end..].to_vec();
    let mut lines = head.split("\r\n");
    let status_line = lines.next().unwrap_or("");
    let status_code = status_line
        .split_whitespace()
        .nth(1)
        .and_then(|s| s.parse::<u16>().ok())
        .unwrap_or(502);

    let mut headers = Vec::new();
    for line in lines {
        if let Some((k, v)) = line.split_once(':') {
            headers.push((k.trim().to_string(), v.trim().to_string()));
        }
    }

    Ok((status_code, headers, leftover))
}

async fn write_ws_handshake<S>(
    stream: &mut S,
    path_and_query: &str,
    cfg: &HaUpstreamConfig,
    req_headers: &hyper::HeaderMap,
) -> Result<(), String>
where
    S: AsyncWrite + Unpin,
{
    let mut raw = format!(
        "GET {} HTTP/1.1\r\nHost: {}\r\nOrigin: {}\r\n",
        path_and_query, cfg.host_header, cfg.origin
    );
    for (k, v) in req_headers.iter() {
        let lower = k.as_str().to_ascii_lowercase();
        if lower == "host" || lower == "origin" {
            continue;
        }
        if let Ok(val) = v.to_str() {
            raw.push_str(&format!("{}: {}\r\n", k.as_str(), val));
        }
    }
    raw.push_str("\r\n");
    stream.write_all(raw.as_bytes()).await.map_err(|e| e.to_string())?;
    stream.flush().await.map_err(|e| e.to_string())?;
    Ok(())
}

async fn handle_ws_upgrade(
    req: Request<Incoming>,
    cfg: HaUpstreamConfig,
) -> Result<Response<ProxyBody>, Infallible> {
    let path_and_query = req
        .uri()
        .path_and_query()
        .map(|pq| pq.as_str())
        .unwrap_or("/")
        .to_string();

    let addr = format!("{}:{}", cfg.host, cfg.port);
    let tcp = match tokio::time::timeout(Duration::from_secs(10), TcpStream::connect(&addr)).await {
        Ok(Ok(s)) => s,
        Ok(Err(e)) => {
            return Ok(empty_or_text_response(
                StatusCode::BAD_GATEWAY,
                &format!("Kan geen WebSocket-verbinding maken: {}", e),
            ));
        }
        Err(_) => {
            return Ok(empty_or_text_response(
                StatusCode::GATEWAY_TIMEOUT,
                "Time-out bij WebSocket-verbinding.",
            ));
        }
    };

    let (status_code, resp_headers, leftover, upstream_box) = if cfg.is_tls {
        let tls_cfg = match native_tls::TlsConnector::builder()
            .danger_accept_invalid_certs(true)
            .build()
        {
            Ok(c) => c,
            Err(e) => {
                return Ok(empty_or_text_response(StatusCode::BAD_GATEWAY, &e.to_string()));
            }
        };
        let connector = tokio_native_tls::TlsConnector::from(tls_cfg);
        let tls_domain = cfg.host.trim_start_matches('[').trim_end_matches(']');
        let mut tls_stream = match connector.connect(tls_domain, tcp).await {
            Ok(s) => s,
            Err(e) => {
                return Ok(empty_or_text_response(StatusCode::BAD_GATEWAY, &e.to_string()));
            }
        };
        if let Err(e) = write_ws_handshake(&mut tls_stream, &path_and_query, &cfg, req.headers()).await {
            return Ok(empty_or_text_response(StatusCode::BAD_GATEWAY, &e));
        }
        match read_ws_handshake_headers(&mut tls_stream).await {
            Ok((code, hdrs, left)) => (code, hdrs, left, EitherStream::Tls(tls_stream)),
            Err(e) => return Ok(empty_or_text_response(StatusCode::BAD_GATEWAY, &e)),
        }
    } else {
        let mut plain_stream = tcp;
        if let Err(e) = write_ws_handshake(&mut plain_stream, &path_and_query, &cfg, req.headers()).await {
            return Ok(empty_or_text_response(StatusCode::BAD_GATEWAY, &e));
        }
        match read_ws_handshake_headers(&mut plain_stream).await {
            Ok((code, hdrs, left)) => (code, hdrs, left, EitherStream::Plain(plain_stream)),
            Err(e) => return Ok(empty_or_text_response(StatusCode::BAD_GATEWAY, &e)),
        }
    };

    if status_code != 101 {
        let status = StatusCode::from_u16(status_code).unwrap_or(StatusCode::BAD_GATEWAY);
        return Ok(empty_or_text_response(status, "WebSocket upgrade geweigerd."));
    }

    let mut builder = Response::builder().status(StatusCode::SWITCHING_PROTOCOLS);
    for (k, v) in resp_headers {
        let lower = k.to_ascii_lowercase();
        if matches!(
            lower.as_str(),
            "upgrade"
                | "connection"
                | "sec-websocket-accept"
                | "sec-websocket-protocol"
                | "sec-websocket-extensions"
                | "set-cookie"
        ) {
            let final_val = if lower == "set-cookie" {
                rewrite_set_cookie(&v)
            } else {
                v
            };
            if let (Ok(hn), Ok(hv)) = (
                HeaderName::from_bytes(lower.as_bytes()),
                HeaderValue::from_str(&final_val),
            ) {
                builder = builder.header(hn, hv);
            }
        }
    }

    match upstream_box {
        EitherStream::Plain(s) => {
            tokio::spawn(bridge_ws(req, s, leftover));
        }
        EitherStream::Tls(s) => {
            tokio::spawn(bridge_ws(req, s, leftover));
        }
    }

    let response = builder
        .body(
            Full::new(Bytes::new())
                .map_err(|never| match never {})
                .boxed(),
        )
        .unwrap();
    Ok(response)
}

enum EitherStream {
    Plain(TcpStream),
    Tls(tokio_native_tls::TlsStream<TcpStream>),
}

async fn handle_request(
    req: Request<Incoming>,
    config: Arc<RwLock<Option<HaUpstreamConfig>>>,
    client: reqwest::Client,
    proxy_port: u16,
) -> Result<Response<ProxyBody>, Infallible> {
    let cfg = {
        let guard = config.read().await;
        match guard.clone() {
            Some(c) => c,
            None => {
                return Ok(empty_or_text_response(
                    StatusCode::SERVICE_UNAVAILABLE,
                    "Web-app is nog niet ingesteld.",
                ));
            }
        }
    };

    if is_websocket_upgrade(&req) {
        return handle_ws_upgrade(req, cfg).await;
    }

    let proxy_origin = format!("http://127.0.0.1:{}", proxy_port);
    let path_and_query = req
        .uri()
        .path_and_query()
        .map(|pq| pq.as_str())
        .unwrap_or("/")
        .to_string();
    let target_url = format!("{}{}", cfg.origin, path_and_query);
    let method = req.method().as_str().to_string();

    let wants_html = cfg.inject_ha_auth
        && (req
            .headers()
            .get("accept")
            .and_then(|v| v.to_str().ok())
            .map(|s| s.to_ascii_lowercase().contains("text/html"))
            .unwrap_or(false)
            || req
                .headers()
                .get("sec-fetch-dest")
                .and_then(|v| v.to_str().ok())
                .map(|s| {
                    let l = s.to_ascii_lowercase();
                    l == "document" || l == "iframe"
                })
                .unwrap_or(false));

    let req_headers = req.headers().clone();
    let body_bytes = match req.into_body().collect().await {
        Ok(c) => c.to_bytes(),
        Err(e) => {
            return Ok(empty_or_text_response(
                StatusCode::BAD_REQUEST,
                &format!("Kan verzoek niet lezen: {}", e),
            ));
        }
    };

    let reqwest_method = match reqwest::Method::from_bytes(method.as_bytes()) {
        Ok(m) => m,
        Err(_) => {
            return Ok(empty_or_text_response(
                StatusCode::BAD_REQUEST,
                "Ongeldige HTTP-methode.",
            ));
        }
    };

    let mut out_req = client.request(reqwest_method, &target_url);
    out_req = out_req.header("host", &cfg.host_header);

    for (k, v) in req_headers.iter() {
        let lower = k.as_str().to_ascii_lowercase();
        if matches!(
            lower.as_str(),
            "host" | "connection" | "keep-alive" | "transfer-encoding" | "proxy-connection"
        ) || lower.starts_with("sec-fetch-")
        {
            continue;
        }
        if wants_html && lower == "accept-encoding" {
            continue;
        }
        if (lower == "origin" || lower == "referer") && v.to_str().is_ok() {
            let val = v.to_str().unwrap();
            let rewritten = if let Some(rest) = val.strip_prefix(&proxy_origin) {
                format!("{}{}", cfg.origin, rest)
            } else {
                val.to_string()
            };
            out_req = out_req.header(lower.as_str(), rewritten);
            continue;
        }
        if let Ok(val) = v.to_str() {
            out_req = out_req.header(lower.as_str(), val);
        } else {
            out_req = out_req.header(lower.as_str(), v.as_bytes());
        }
    }

    if wants_html {
        out_req = out_req.header("accept-encoding", "identity");
    }
    if !body_bytes.is_empty() {
        out_req = out_req.body(body_bytes);
    }

    let upstream_resp = match out_req.send().await {
        Ok(r) => r,
        Err(e) => {
            let label = if cfg.inject_ha_auth {
                "Home Assistant"
            } else {
                "de website"
            };
            return Ok(empty_or_text_response(
                StatusCode::BAD_GATEWAY,
                &format!("Kan {} niet bereiken ({}): {}", label, cfg.origin, e),
            ));
        }
    };

    let status_u16 = upstream_resp.status().as_u16();
    let status = StatusCode::from_u16(status_u16).unwrap_or(StatusCode::BAD_GATEWAY);
    let resp_headers = upstream_resp.headers().clone();

    let content_type = resp_headers
        .get("content-type")
        .and_then(|v| v.to_str().ok())
        .map(|s| s.to_ascii_lowercase())
        .unwrap_or_default();
    let content_encoding = resp_headers
        .get("content-encoding")
        .and_then(|v| v.to_str().ok())
        .map(|s| s.trim().to_ascii_lowercase())
        .unwrap_or_default();

    let should_inject_html = cfg.inject_ha_auth
        && status_u16 < 400
        && status_u16 != 204
        && status_u16 != 304
        && !(300..400).contains(&status_u16)
        && content_type.contains("text/html")
        && (content_encoding.is_empty() || content_encoding == "identity");

    let mut builder = Response::builder().status(status);
    for (k, v) in resp_headers.iter() {
        let lower = k.as_str().to_ascii_lowercase();
        if matches!(
            lower.as_str(),
            "x-frame-options"
                | "content-security-policy"
                | "content-security-policy-report-only"
                | "strict-transport-security"
                | "transfer-encoding"
                | "connection"
                | "keep-alive"
                | "upgrade"
        ) {
            continue;
        }
        if should_inject_html && lower == "content-length" {
            continue;
        }
        if lower == "location" {
            if let Ok(val) = v.to_str() {
                let rewritten = rewrite_location(val, &cfg.origin, &proxy_origin);
                if let Ok(hv) = HeaderValue::from_str(&rewritten) {
                    builder = builder.header("location", hv);
                }
                continue;
            }
        }
        if lower == "set-cookie" {
            if let Ok(val) = v.to_str() {
                let rewritten = rewrite_set_cookie(val);
                if let Ok(hv) = HeaderValue::from_str(&rewritten) {
                    builder = builder.header("set-cookie", hv);
                }
                continue;
            }
        }
        if let (Ok(hn), Ok(hv)) = (
            HeaderName::from_bytes(lower.as_bytes()),
            HeaderValue::from_bytes(v.as_bytes()),
        ) {
            builder = builder.header(hn, hv);
        }
    }

    if should_inject_html {
        let raw_bytes = match upstream_resp.bytes().await {
            Ok(b) => b,
            Err(e) => {
                return Ok(empty_or_text_response(
                    StatusCode::BAD_GATEWAY,
                    &format!("Fout bij lezen HTML-pagina: {}", e),
                ));
            }
        };
        let injected = inject_script_into_html(&raw_bytes, &cfg.token);
        let resp = builder
            .body(
                Full::new(injected)
                    .map_err(|never| match never {})
                    .boxed(),
            )
            .unwrap();
        Ok(resp)
    } else {
        let stream = upstream_resp
            .bytes_stream()
            .map_ok(Frame::data)
            .map_err(|e| std::io::Error::new(std::io::ErrorKind::Other, e));
        let body = StreamBody::new(stream).boxed();
        let resp = builder.body(body).unwrap();
        Ok(resp)
    }
}

async fn ensure_server_running(slot: &ProxySlot, client: &reqwest::Client) -> Result<u16, String> {
    let mut port_guard = slot.port.lock().await;
    if let Some(p) = *port_guard {
        return Ok(p);
    }

    let listener = match TcpListener::bind(("127.0.0.1", slot.preferred_port)).await {
        Ok(l) => l,
        Err(_) => TcpListener::bind(("127.0.0.1", 0))
            .await
            .map_err(|e| format!("Kan lokale proxy niet starten: {}", e))?,
    };
    let bound_port = listener
        .local_addr()
        .map_err(|e| format!("Kan proxy-poort niet lezen: {}", e))?
        .port();

    let config = slot.config.clone();
    let client_arc = client.clone();

    tokio::spawn(async move {
        loop {
            let (stream, _) = match listener.accept().await {
                Ok(pair) => pair,
                Err(_) => continue,
            };
            let io = TokioIo::new(stream);
            let cfg_clone = config.clone();
            let cli_clone = client_arc.clone();
            tokio::spawn(async move {
                let svc = service_fn(move |req| {
                    handle_request(req, cfg_clone.clone(), cli_clone.clone(), bound_port)
                });
                let _ = http1::Builder::new()
                    .serve_connection(io, svc)
                    .with_upgrades()
                    .await;
            });
        }
    });

    *port_guard = Some(bound_port);
    Ok(bound_port)
}

#[tauri::command]
pub async fn ha_start_proxy(
    state: tauri::State<'_, HaProxyState>,
    url: String,
    token: String,
) -> Result<HaProxyInfo, String> {
    let (cfg, initial_path) = normalize_ha_url(&url, &token, true)?;
    let normalized_origin = cfg.origin.clone();
    {
        let mut guard = state.ha.config.write().await;
        *guard = Some(cfg);
    }
    let port = ensure_server_running(&state.ha, &state.client).await?;
    let proxy_origin = format!("http://127.0.0.1:{}", port);
    let iframe_url = format!("{}{}", proxy_origin, initial_path);
    Ok(HaProxyInfo {
        proxy_origin,
        iframe_url,
        normalized_origin,
    })
}

#[tauri::command]
pub async fn web_start_proxy(
    state: tauri::State<'_, HaProxyState>,
    url: String,
) -> Result<HaProxyInfo, String> {
    let (cfg, initial_path) = normalize_ha_url(&url, "", false)?;
    let normalized_origin = cfg.origin.clone();
    {
        let mut guard = state.web.config.write().await;
        *guard = Some(cfg);
    }
    let port = ensure_server_running(&state.web, &state.client).await?;
    let proxy_origin = format!("http://127.0.0.1:{}", port);
    let iframe_url = format!("{}{}", proxy_origin, initial_path);
    Ok(HaProxyInfo {
        proxy_origin,
        iframe_url,
        normalized_origin,
    })
}

#[tauri::command]
pub async fn ha_test_connection(url: String, token: String) -> Result<HaTestResult, String> {
    let (cfg, _) = normalize_ha_url(&url, &token, true)?;
    let client = reqwest::Client::builder()
        .danger_accept_invalid_certs(true)
        .connect_timeout(Duration::from_secs(6))
        .timeout(Duration::from_secs(8))
        .build()
        .map_err(|e| format!("Kan HTTP-client niet aanmaken: {}", e))?;

    if !cfg.token.is_empty() {
        let api_url = format!("{}/api/", cfg.origin);
        let resp = client
            .get(&api_url)
            .header("Authorization", format!("Bearer {}", cfg.token))
            .send()
            .await
            .map_err(|e| {
                format!(
                    "Kan {} niet bereiken. Controleer het adres en of Home Assistant draait ({}).",
                    cfg.origin, e
                )
            })?;
        let status = resp.status().as_u16();
        if status == 401 || status == 403 {
            return Err(
                "Het Long-Lived Access Token is ongeldig of geweigerd door Home Assistant (401/403)."
                    .to_string(),
            );
        }
        if status >= 400 {
            return Err(format!(
                "Home Assistant gaf foutcode {} terug op /api/.",
                status
            ));
        }

        let mut location_name = None;
        let mut version = None;
        if let Ok(cfg_resp) = client
            .get(format!("{}/api/config", cfg.origin))
            .header("Authorization", format!("Bearer {}", cfg.token))
            .send()
            .await
        {
            if cfg_resp.status().is_success() {
                if let Ok(text) = cfg_resp.text().await {
                    if let Ok(json) = serde_json::from_str::<serde_json::Value>(&text) {
                        location_name = json
                            .get("location_name")
                            .and_then(|v| v.as_str())
                            .map(|s| s.to_string());
                        version = json
                            .get("version")
                            .and_then(|v| v.as_str())
                            .map(|s| s.to_string());
                    }
                }
            }
        }

        return Ok(HaTestResult {
            ok: true,
            status,
            authenticated: true,
            location_name,
            version,
            normalized_origin: cfg.origin,
            message: "Verbonden met Home Assistant.".to_string(),
        });
    }

    let resp = client
        .get(&cfg.origin)
        .send()
        .await
        .map_err(|e| {
            format!(
                "Kan {} niet bereiken. Controleer het adres en of Home Assistant draait ({}).",
                cfg.origin, e
            )
        })?;
    let status = resp.status().as_u16();
    if status >= 400 {
        return Err(format!("Server gaf foutcode {} terug.", status));
    }

    Ok(HaTestResult {
        ok: true,
        status,
        authenticated: false,
        location_name: None,
        version: None,
        normalized_origin: cfg.origin,
        message: "Server bereikbaar. Log handmatig in binnen Home Assistant.".to_string(),
    })
}

#[tauri::command]
pub async fn ha_fetch_rooms(url: String, token: String) -> Result<serde_json::Value, String> {
    let (cfg, _) = normalize_ha_url(&url, &token, true)?;
    if cfg.token.is_empty() {
        return Err("Voor de native kamers-weergave is een Long-Lived Access Token nodig.".to_string());
    }

    let client = reqwest::Client::builder()
        .danger_accept_invalid_certs(true)
        .connect_timeout(Duration::from_secs(6))
        .timeout(Duration::from_secs(10))
        .build()
        .map_err(|e| format!("Kan HTTP-client niet aanmaken: {}", e))?;

    let auth = format!("Bearer {}", cfg.token);
    let states_url = format!("{}/api/states", cfg.origin);
    let template_url = format!("{}/api/template", cfg.origin);

    let area_template = r#"[{% for a in areas() %}{"id":{{ a | tojson }},"name":{{ area_name(a) | tojson }},"entities":{{ area_entities(a) | tojson }}}{% if not loop.last %},{% endif %}{% endfor %}]"#;

    let (states_res, areas_res) = tokio::join!(
        client.get(&states_url).header("Authorization", &auth).send(),
        client
            .post(&template_url)
            .header("Authorization", &auth)
            .header("Content-Type", "application/json")
            .body(serde_json::json!({ "template": area_template }).to_string())
            .send()
    );

    let states_resp = states_res.map_err(|e| format!("Kan Home Assistant niet bereiken: {}", e))?;
    if states_resp.status().as_u16() == 401 || states_resp.status().as_u16() == 403 {
        return Err("Long-Lived Access Token is ongeldig of geweigerd.".to_string());
    }
    if !states_resp.status().is_success() {
        return Err(format!("Home Assistant gaf foutcode {} terug.", states_resp.status().as_u16()));
    }
    let states_text = states_resp.text().await.map_err(|e| e.to_string())?;
    let states: serde_json::Value =
        serde_json::from_str(&states_text).unwrap_or_else(|_| serde_json::json!([]));

    let mut areas = serde_json::json!([]);
    if let Ok(resp) = areas_res {
        if resp.status().is_success() {
            if let Ok(txt) = resp.text().await {
                if let Ok(parsed) = serde_json::from_str::<serde_json::Value>(&txt) {
                    if parsed.is_array() {
                        areas = parsed;
                    }
                }
            }
        }
    }

    Ok(serde_json::json!({
        "areas": areas,
        "states": states
    }))
}

#[tauri::command]
pub async fn ha_call_service(
    url: String,
    token: String,
    domain: String,
    service: String,
    entity_id: String,
) -> Result<(), String> {
    let (cfg, _) = normalize_ha_url(&url, &token, true)?;
    if cfg.token.is_empty() {
        return Err("Geen Long-Lived Access Token ingesteld.".to_string());
    }
    let client = reqwest::Client::builder()
        .danger_accept_invalid_certs(true)
        .connect_timeout(Duration::from_secs(6))
        .timeout(Duration::from_secs(8))
        .build()
        .map_err(|e| format!("Kan HTTP-client niet aanmaken: {}", e))?;

    let svc_url = format!("{}/api/services/{}/{}", cfg.origin, domain, service);
    let resp = client
        .post(&svc_url)
        .header("Authorization", format!("Bearer {}", cfg.token))
        .header("Content-Type", "application/json")
        .body(serde_json::json!({ "entity_id": entity_id }).to_string())
        .send()
        .await
        .map_err(|e| format!("Kan opdracht niet versturen: {}", e))?;

    if !resp.status().is_success() {
        return Err(format!("Home Assistant gaf foutcode {} terug.", resp.status().as_u16()));
    }
    Ok(())
}
