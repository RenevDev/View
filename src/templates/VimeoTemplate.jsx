import { useEffect, useRef } from "react";
import SlideFrame from "./SlideFrame";

function extractVimeoId(url) {
  if (!url) return "";
  const m = String(url).trim().match(/vimeo\.com\/(?:video\/)?(\d+)/);
  return m?.[1] || "";
}

export default function VimeoTemplate({ slide, onVideoEnded }) {
  const iframeRef = useRef(null);
  const videoId = extractVimeoId(slide.videoUrl || slide.link);
  const isMuted = slide.videoMuted !== false;
  const advanceOnEnd = Boolean(slide.advanceOnVideoEnd);
  const embedUrl = videoId
    ? `https://player.vimeo.com/video/${videoId}?autoplay=1&muted=${isMuted ? 1 : 0}&loop=${advanceOnEnd ? 0 : 1}${isMuted && !advanceOnEnd ? "&background=1" : ""}`
    : "";

  useEffect(() => {
    if (!advanceOnEnd || !videoId) return;
    function onMsg(e) {
      if (typeof e.data !== "string") return;
      try {
        const payload = JSON.parse(e.data);
        if (payload?.event === "finish") {
          onVideoEnded?.();
        }
      } catch {}
    }
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [advanceOnEnd, videoId, onVideoEnded]);

  return (
    <SlideFrame align="full" padding="none">
      <div className="ww-image-pane is-full">
        {embedUrl ? (
          <iframe
            ref={iframeRef}
            src={embedUrl}
            title={slide.title || "Vimeo video"}
            allow="autoplay; fullscreen"
            allowFullScreen
            onLoad={() => {
              const win = iframeRef.current?.contentWindow;
              if (win && advanceOnEnd) {
                win.postMessage(JSON.stringify({ method: "addEventListener", value: "finish" }), "*");
              }
            }}
            style={{ width: "100%", height: "100%", border: "none", display: "block" }}
          />
        ) : (
          <div className="ww-image-placeholder">
            <span className="material-symbols-rounded" aria-hidden="true">
              movie
            </span>
            <span>Geen geldige Vimeo-link opgegeven</span>
          </div>
        )}
      </div>
    </SlideFrame>
  );
}
