const IMAGE_CACHE_NAME = "wachtwijs-images-v1";
const memoryBlobUrls = new Map();
const pendingFetches = new Map();

export async function getCachedImageUrl(url) {
  const raw = String(url || "").trim();
  if (!raw || raw.startsWith("data:") || raw.startsWith("blob:")) {
    return raw;
  }
  if (memoryBlobUrls.has(raw)) {
    return memoryBlobUrls.get(raw);
  }
  if (pendingFetches.has(raw)) {
    return pendingFetches.get(raw);
  }
  if (typeof caches === "undefined") {
    return raw;
  }
  const job = (async () => {
    try {
      const cache = await caches.open(IMAGE_CACHE_NAME);
      let match = await cache.match(raw);
      if (!match) {
        let res = null;
        try {
          const direct = await fetch(raw, { mode: "cors" });
          if (direct.ok) res = direct;
        } catch {}
        if (!res && raw.startsWith("https://")) {
          try {
            const proxied = await fetch(`/api/image-proxy?url=${encodeURIComponent(raw)}`);
            if (proxied.ok) res = proxied;
          } catch {}
        }
        if (res) {
          const blob = await res.clone().blob();
          if (blob.size > 0) {
            await cache.put(raw, res);
            const objUrl = URL.createObjectURL(blob);
            memoryBlobUrls.set(raw, objUrl);
            return objUrl;
          }
        }
      } else {
        const blob = await match.blob();
        if (blob.size > 0) {
          const objUrl = URL.createObjectURL(blob);
          memoryBlobUrls.set(raw, objUrl);
          return objUrl;
        }
      }
    } catch {}
    return raw;
  })();
  pendingFetches.set(raw, job);
  try {
    return await job;
  } finally {
    pendingFetches.delete(raw);
  }
}

export function precacheSlideImages(slides) {
  if (!Array.isArray(slides)) return;
  for (const s of slides) {
    const img = String(s?.image || "").trim();
    if (img.startsWith("https://")) {
      getCachedImageUrl(img).catch(() => {});
    }
  }
}
