import { useEffect, useRef } from "react";
import SlideFrame from "./SlideFrame";

function extractYouTubeId(url) {
  if (!url) return "";
  const str = String(url).trim();
  const patterns = [
    /[?&]v=([a-zA-Z0-9_-]{11})/,
    /youtu\.be\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/,
  ];
  for (const re of patterns) {
    const m = str.match(re);
    if (m?.[1]) return m[1];
  }
  return "";
}

export default function YouTubeTemplate({ slide, onVideoEnded }) {
  const iframeRef = useRef(null);
  const videoId = extractYouTubeId(slide.videoUrl || slide.link);
  const isMuted = slide.videoMuted !== false;
  const advanceOnEnd = Boolean(slide.advanceOnVideoEnd);
  const ccParam = slide.youtubeCaptions ? 1 : 0;
  const originParam =
    typeof window !== "undefined" &&
    (window.location.protocol === "http:" || window.location.protocol === "https:")
      ? `&origin=${encodeURIComponent(window.location.origin)}`
      : "";

  const embedUrl = videoId
    ? `https://www.youtube.com/embed/${videoId}?autoplay=1&mute=1&loop=${advanceOnEnd ? 0 : 1}${advanceOnEnd ? "" : `&playlist=${videoId}`}&controls=0&rel=0&playsinline=1&enablejsapi=1&cc_load_policy=${ccParam}&hl=nl${originParam}`
    : "";

  function sendCommand(func, args = []) {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(JSON.stringify({ event: "command", func, args }), "*");
  }

  function syncAudioAndPlay() {
    if (!videoId) return;
    if (isMuted) {
      sendCommand("mute");
    } else {
      sendCommand("unMute");
      sendCommand("setVolume", [100]);
    }
    sendCommand("playVideo");
  }

  useEffect(() => {
    if (!videoId) return;
    syncAudioAndPlay();
    const t1 = setTimeout(syncAudioAndPlay, 400);
    const t2 = setTimeout(syncAudioAndPlay, 1200);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [videoId, isMuted]);

  useEffect(() => {
    if (!advanceOnEnd || !videoId) return;
    function onMsg(e) {
      if (typeof e.data !== "string") return;
      try {
        const payload = JSON.parse(e.data);
        if (payload?.event === "infoDelivery" && payload?.info?.playerState === 0) {
          onVideoEnded?.();
        } else if (payload?.event === "onStateChange" && payload?.info === 0) {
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
            title={slide.title || "YouTube video"}
            allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
            allowFullScreen
            onLoad={() => {
              syncAudioAndPlay();
              const win = iframeRef.current?.contentWindow;
              if (win) {
                win.postMessage(JSON.stringify({ event: "listening" }), "*");
              }
            }}
            style={{ width: "100%", height: "100%", border: "none", display: "block" }}
          />
        ) : (
          <div className="ww-image-placeholder">
            <span className="material-symbols-rounded" aria-hidden="true">
              smart_display
            </span>
            <span>Geen geldige YouTube-link opgegeven</span>
          </div>
        )}
      </div>
    </SlideFrame>
  );
}
