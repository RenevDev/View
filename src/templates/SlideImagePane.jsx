import { useEffect, useRef, useState } from "react";
import { getCachedImageUrl } from "./imageCache";

function compressSlideImage(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const raw = typeof reader.result === "string" ? reader.result : "";
      if (!raw) return resolve("");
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
        if (!ctx) return resolve(raw);
        ctx.drawImage(img, 0, 0, w, h);
        try {
          resolve(canvas.toDataURL("image/jpeg", 0.85));
        } catch {
          resolve(raw);
        }
      };
      img.onerror = () => resolve(raw);
      img.src = raw;
    };
    reader.onerror = () => resolve("");
    reader.readAsDataURL(file);
  });
}

export default function SlideImagePane({
  src,
  alt = "Dia afbeelding",
  fit = "contain",
  bgColor = "#000000",
  rotation = 0,
  side = false,
  editable = false,
  onUpdate,
}) {
  const paneRef = useRef(null);
  const inputRef = useRef(null);
  const [naturalSize, setNaturalSize] = useState(null);
  const [paneSize, setPaneSize] = useState({ width: 0, height: 0 });
  const [resolvedSrc, setResolvedSrc] = useState(src || "");

  useEffect(() => {
    setNaturalSize(null);
    let cancelled = false;
    setResolvedSrc(src || "");
    if (src) {
      getCachedImageUrl(src).then((cached) => {
        if (!cancelled && cached) setResolvedSrc(cached);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [src]);

  useEffect(() => {
    const el = paneRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect) {
        setPaneSize({ width: rect.width, height: rect.height });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const normRot = ((Number(rotation) || 0) % 360 + 360) % 360;
  const isQuarterTurn = normRot === 90 || normRot === 270;

  const aspectRatio = naturalSize
    ? isQuarterTurn
      ? naturalSize.height / naturalSize.width
      : naturalSize.width / naturalSize.height
    : null;

  const paneStyle = side
    ? aspectRatio && paneSize.height > 0
      ? { width: `${Math.round(paneSize.height * aspectRatio)}px`, maxWidth: "100%", height: "100%", ...(fit === "contain" ? { backgroundColor: bgColor } : {}) }
      : { width: "45vw", maxWidth: "100%", height: "100%", ...(fit === "contain" ? { backgroundColor: bgColor } : {}) }
    : fit === "contain"
      ? { backgroundColor: bgColor }
      : undefined;

  const imgStyle = {
    position: "absolute",
    top: "50%",
    left: "50%",
    objectFit: fit === "cover" ? "cover" : "contain",
    width: isQuarterTurn && paneSize.height > 0 ? `${paneSize.height}px` : "100%",
    height: isQuarterTurn && paneSize.width > 0 ? `${paneSize.width}px` : "100%",
    transform: `translate(-50%, -50%)${normRot ? ` rotate(${normRot}deg)` : ""}`,
    maxWidth: "none",
    maxHeight: "none",
  };

  return (
    <div
      ref={paneRef}
      className={`ww-image-pane ${side ? "is-side" : "is-full"} ${fit === "cover" ? "is-cover" : "is-contain"} ${editable ? "is-editable" : ""}`}
      style={paneStyle}
      onClick={editable ? () => inputRef.current?.click() : undefined}
      title={editable ? "Klik om een afbeelding te kiezen" : undefined}
    >
      {resolvedSrc ? (
        <img
          key={src || "empty"}
          src={resolvedSrc}
          alt={alt}
          referrerPolicy="no-referrer"
          style={imgStyle}
          onError={(e) => {
            const imgEl = e.currentTarget;
            if (!imgEl.dataset.proxyTried && String(src || "").startsWith("https://")) {
              imgEl.dataset.proxyTried = "1";
              imgEl.src = `/api/image-proxy?url=${encodeURIComponent(String(src).trim())}`;
            }
          }}
          onLoad={(e) => {
            const { naturalWidth, naturalHeight } = e.currentTarget;
            if (naturalWidth > 0 && naturalHeight > 0) {
              setNaturalSize({ width: naturalWidth, height: naturalHeight });
            }
          }}
        />
      ) : (
        <div className="ww-image-placeholder">
          <span className="material-symbols-rounded" aria-hidden="true">
            image
          </span>
          <span>
            {editable
              ? "Klik hier om een afbeelding te kiezen"
              : "Geen afbeelding opgegeven"}
          </span>
        </div>
      )}

      {editable && (
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          style={{ display: "none" }}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            const image = await compressSlideImage(file);
            if (image) {
              onUpdate?.({ image, showImage: true });
            }
          }}
        />
      )}
    </div>
  );
}
