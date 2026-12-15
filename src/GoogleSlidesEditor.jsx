import { useState, useEffect, useRef } from "react";
import { WW_TEMPLATES, SlideView, SlideSplitImageBox } from "./Slides";

export function GoogleSlidesEditor({
  presentation,
  activeItem,
  onSelectItem,
  onUpdatePresentation,
  onCreateSlideWithTemplate,
  onDuplicateSlide,
  onDeleteSlide,
  onOpenWWFile,
  onSaveWWFile,
  onNewPresentation,
  onResetPresentation,
}) {
  const slides = presentation?.slides || [];
  const activeIdx =
    typeof activeItem === "number" && slides[activeItem] ? activeItem : 0;
  const [showTemplates, setShowTemplates] = useState(false);
  const [scale, setScale] = useState(0.6);
  const feedRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    const el = feedRef.current;
    if (!el) return;
    function updateScale() {
      const w = Math.max(320, el.clientWidth - 48);
      setScale(Math.min(w / 1280, 0.85));
    }
    updateScale();
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(updateScale);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener("resize", updateScale);
    return () => window.removeEventListener("resize", updateScale);
  }, []);

  function updateSlide(idx, changes) {
    const nextSlides = slides.map((s, i) => (i === idx ? { ...s, ...changes } : s));
    onUpdatePresentation({ ...presentation, slides: nextSlides });
  }

  function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      onOpenWWFile(String(ev.target?.result || ""), file.name);
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  return (
    <div className="gs-shell">
      <header className="gs-header">
        <div className="gs-header-left">
          <input
            type="text"
            className="gs-doc-title"
            value={presentation?.title || ""}
            placeholder="Naamloze presentatie"
            onChange={(e) =>
              onUpdatePresentation({ ...presentation, title: e.target.value })
            }
          />
        </div>
        <div className="gs-header-right">
          <button type="button" className="gs-btn-save" onClick={onSaveWWFile}>
            <span className="material-symbols-rounded" aria-hidden="true">
              download
            </span>
            <span>Opslaan</span>
          </button>
        </div>
      </header>

      <div className="gs-toolbar">
        <button
          type="button"
          className="gs-tool-btn"
          onClick={() => setShowTemplates((v) => !v)}
          title="Nieuwe dia"
        >
          <span className="material-symbols-rounded" aria-hidden="true">add</span>
          <span>Nieuwe dia</span>
        </button>
        <div className="gs-tool-sep" />
        <button
          type="button"
          className="gs-tool-btn"
          onClick={() => fileInputRef.current?.click()}
        >
          <span className="material-symbols-rounded" aria-hidden="true">folder_open</span>
          <span>Open .ww</span>
        </button>
        <button type="button" className="gs-tool-btn" onClick={onNewPresentation}>
          <span>Nieuw</span>
        </button>
        <button type="button" className="gs-tool-btn" onClick={onResetPresentation}>
          <span>Reset</span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".ww,.json"
          style={{ display: "none" }}
          onChange={handleFileChange}
        />
      </div>

      <div className="gs-center" style={{ position: "relative" }}>
        <div className="gs-scroll-feed" ref={feedRef}>
          {slides.map((slide, idx) => {
            const isSelected = idx === activeIdx;
            const duration = Math.max(1, Number(slide?.duration) || 8);
            return (
              <div
                key={slide.id || idx}
                className={`gs-slide-card ${isSelected ? "is-selected" : ""}`}
                onMouseDown={() => onSelectItem(idx)}
              >
                <div className="gs-slide-card-bar">
                  <span className="gs-slide-card-num">Dia {idx + 1}</span>
                  <div className="gs-duration-group" title="Duur van deze dia">
                    <button
                      type="button"
                      className="gs-tool-icon-btn"
                      onClick={() => updateSlide(idx, { duration: Math.max(2, duration - 1) })}
                    >
                      -
                    </button>
                    <span className="gs-duration-val">{duration}s</span>
                    <button
                      type="button"
                      className="gs-tool-icon-btn"
                      onClick={() => updateSlide(idx, { duration: Math.min(120, duration + 1) })}
                    >
                      +
                    </button>
                  </div>
                  <input
                    type="url"
                    className="gs-link-input"
                    placeholder="QR-link (https://...)"
                    value={slide?.link || ""}
                    onChange={(e) => updateSlide(idx, { link: e.target.value })}
                  />
                  <button
                    type="button"
                    className="gs-tool-icon-btn"
                    title="Dupliceer dia"
                    onClick={() => {
                      onSelectItem(idx);
                      onDuplicateSlide();
                    }}
                  >
                    <span className="material-symbols-rounded" style={{ fontSize: 18 }}>
                      content_copy
                    </span>
                  </button>
                  <button
                    type="button"
                    className="gs-tool-icon-btn"
                    title="Verwijder dia"
                    disabled={slides.length <= 1}
                    onClick={() => {
                      onSelectItem(idx);
                      onDeleteSlide();
                    }}
                  >
                    <span className="material-symbols-rounded" style={{ fontSize: 18 }}>
                      delete
                    </span>
                  </button>
                </div>

                <div
                  className="gs-slide-outer"
                  style={{
                    width: `${1280 * scale}px`,
                    height: `${720 * scale}px`,
                  }}
                >
                  <div
                    className="gs-slide-scaler"
                    style={{ transform: `scale(${scale})` }}
                  >
                    <div className="content-row" style={{ width: "1280px", height: "720px" }}>
                      <div className="content-box">
                        <div className="slide-player">
                          <div className="slide-stage">
                            <SlideView
                              slide={slide}
                              editable={true}
                              onUpdate={(changes) => updateSlide(idx, changes)}
                            />
                          </div>
                        </div>
                      </div>
                      <SlideSplitImageBox
                        slide={slide}
                        editable={true}
                        onUpdate={(changes) => updateSlide(idx, changes)}
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {showTemplates && (
          <div className="gs-template-popover">
            <div className="gs-template-head">
              <strong>Kies een dia-template</strong>
              <button
                type="button"
                className="gs-tool-icon-btn"
                onClick={() => setShowTemplates(false)}
              >
                ✕
              </button>
            </div>
            <div className="gs-template-grid">
              {WW_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  className="gs-template-card"
                  onClick={() => {
                    onCreateSlideWithTemplate(tpl.id);
                    setShowTemplates(false);
                  }}
                >
                  <span className="gs-template-cat">{tpl.category}</span>
                  <span className="gs-template-name">{tpl.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
