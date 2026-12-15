import { useRef } from "react";
import SlideFrame from "./SlideFrame";

export default function VideoTemplate({ slide, editable = false, onUpdate, onVideoEnded }) {
  const inputRef = useRef(null);
  const src = (slide.videoUrl || "").trim();

  return (
    <SlideFrame align="full" padding="none">
      <div
        className={`ww-image-pane is-full ${editable ? "is-editable" : ""}`}
        onClick={editable && !src ? () => inputRef.current?.click() : undefined}
        title={editable && !src ? "Klik om een video te kiezen" : undefined}
      >
        {src ? (
          <video
            src={src}
            autoPlay
            muted={slide.videoMuted !== false}
            loop={!slide.advanceOnVideoEnd}
            playsInline
            onEnded={() => {
              if (slide.advanceOnVideoEnd) onVideoEnded?.();
            }}
            style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
          />
        ) : (
          <div className="ww-image-placeholder">
            <span className="material-symbols-rounded" aria-hidden="true">
              videocam
            </span>
            <span>
              {editable
                ? "Klik hier om een video te uploaden (.mp4 / .webm)"
                : "Geen video opgegeven"}
            </span>
          </div>
        )}

        {editable && (
          <input
            ref={inputRef}
            type="file"
            accept="video/*"
            style={{ display: "none" }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = () => {
                if (typeof reader.result === "string") {
                  onUpdate?.({ videoUrl: reader.result });
                }
              };
              reader.readAsDataURL(file);
              e.target.value = "";
            }}
          />
        )}
      </div>
    </SlideFrame>
  );
}
