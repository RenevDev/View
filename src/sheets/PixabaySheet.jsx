import React, { useEffect, useState } from "react";
import { BottomSheet, SettingsRow, SettingsSection } from "../ui";

async function downloadImageAsDataUrl(url) {
  let res = null;
  try {
    const proxied = await fetch(`/api/image-proxy?url=${encodeURIComponent(url)}`);
    if (proxied.ok) res = proxied;
  } catch {}
  if (!res) {
    try {
      const direct = await fetch(url, { mode: "cors" });
      if (direct.ok) res = direct;
    } catch {}
  }
  if (!res) return null;
  const blob = await res.blob();
  if (!blob || blob.size === 0) return null;
  const rawDataUrl = await new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => resolve("");
    reader.readAsDataURL(blob);
  });
  if (!rawDataUrl) return null;
  return await new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxSide = 1600;
      const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve(rawDataUrl);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, w, h);
      try {
        resolve(canvas.toDataURL("image/jpeg", 0.86));
      } catch {
        resolve(rawDataUrl);
      }
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

export function PixabaySheet({ open, onClose, onSelectImage, inputStyle }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setResults([]);
      setBusy(false);
    }
  }, [open]);

  async function runSearch() {
    const q = query.trim();
    if (!q) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/pixabay-search?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      setResults(Array.isArray(data?.results) ? data.results : []);
    } catch {
      setResults([]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Afbeelding zoeken (Pixabay)"
      zIndex={10001}
    >
      <div className="m3-settings-list">
        <SettingsSection title="Zoeken">
          <SettingsRow title="Zoekterm" stacked>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <input
                type="text"
                autoFocus
                style={{ ...inputStyle, flex: 1, minWidth: 0 }}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    runSearch();
                  }
                }}
                placeholder="Bijv. laptop, kantoor, natuur..."
              />
              <button
                type="button"
                className="inline-edit-circle-btn"
                title="Zoeken"
                aria-label="Zoeken"
                onClick={runSearch}
                disabled={busy}
              >
                <span className="material-symbols-rounded" aria-hidden="true">
                  {busy ? "progress_activity" : "search"}
                </span>
              </button>
            </div>
          </SettingsRow>
        </SettingsSection>

        {results.length > 0 && (
          <SettingsSection title="Resultaten">
            <div style={{ padding: 12 }}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                  gap: 8,
                  maxHeight: 280,
                  overflowY: "auto",
                }}
              >
                {results.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        const saved =
                          (await downloadImageAsDataUrl(item.url)) ||
                          (item.thumbnail && item.thumbnail !== item.url
                            ? await downloadImageAsDataUrl(item.thumbnail)
                            : null);
                        onSelectImage?.(saved || item.url);
                        onClose?.();
                      } finally {
                        setBusy(false);
                      }
                    }}
                    title={item.title || "Kies afbeelding"}
                    style={{
                      padding: 0,
                      border: "1px solid rgba(128, 128, 128, 0.22)",
                      borderRadius: 12,
                      overflow: "hidden",
                      background: "#000",
                      height: 104,
                      cursor: "pointer",
                    }}
                  >
                    <img
                      src={item.thumbnail || item.url}
                      alt={item.title || "Pixabay resultaat"}
                      referrerPolicy="no-referrer"
                      style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                    />
                  </button>
                ))}
              </div>
            </div>
          </SettingsSection>
        )}
      </div>
    </BottomSheet>
  );
}
