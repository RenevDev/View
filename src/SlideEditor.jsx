import { useRef, useState, useEffect } from "react";
import { WW_TEMPLATES, SlideView, SlideSplitImageBox } from "./Slides";

const SLIDE_DURATION_OPTIONS = [3, 5, 8, 10, 15, 30];

export function SlidesEditorSidebar({
  presentation,
  activeItem,
  onSelectItem,
  onAddSlide,
  onReorderSlides,
  onPlaySlideshow,
  onBackToSettings,
}) {
  const slides = presentation?.slides || [];
  const [draggingIdx, setDraggingIdx] = useState(null);
  const dragStateRef = useRef({
    active: false,
    startY: 0,
    currentIdx: null,
    moved: false,
  });

  useEffect(() => {
    function handlePointerMove(e) {
      const state = dragStateRef.current;
      if (!state.active || state.currentIdx === null) return;

      if (!state.moved && Math.abs(e.clientY - state.startY) > 5) {
        state.moved = true;
        setDraggingIdx(state.currentIdx);
      }

      if (state.moved) {
        const el = document.elementFromPoint(e.clientX, e.clientY);
        const slideBtn = el?.closest?.("[data-slide-idx]");
        if (slideBtn) {
          const overIdx = Number(slideBtn.getAttribute("data-slide-idx"));
          if (
            !Number.isNaN(overIdx) &&
            overIdx !== state.currentIdx &&
            overIdx >= 0 &&
            overIdx < slides.length
          ) {
            onReorderSlides(state.currentIdx, overIdx);
            state.currentIdx = overIdx;
            setDraggingIdx(overIdx);
          }
        }
      }
    }

    function handlePointerUp() {
      const state = dragStateRef.current;
      if (!state.active) return;
      state.active = false;
      state.currentIdx = null;
      setDraggingIdx(null);
    }

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
    };
  }, [slides.length, onReorderSlides]);

  function handleSlidePointerDown(idx, e) {
    if (e.button !== 0) return;
    dragStateRef.current = {
      active: true,
      startY: e.clientY,
      currentIdx: idx,
      moved: false,
    };
    onSelectItem(idx);
  }

  return (
    <nav className="settings-sidebar editor-sidebar">
      <div className="editor-sidebar-top">
        <button
          type="button"
          className={`settings-nav-btn ${activeItem === "file" ? "active" : ""}`}
          onClick={() => onSelectItem("file")}
        >
          <span className="material-symbols-rounded" aria-hidden="true">
            description
          </span>
          <span>Bestand</span>
        </button>

        {/* Onzichtbaar tussen-boxje in plaats van een streepje */}
        <div className="editor-sidebar-spacer" aria-hidden="true" />

        <div className="editor-sidebar-slides">
          {slides.map((slide, idx) => {
            const isSelected = activeItem === idx;
            const isDragging = draggingIdx === idx;
            return (
              <div
                key={slide.id || idx}
                data-slide-idx={idx}
                className={`editor-slide-thumb-item ${isSelected ? "active" : ""} ${isDragging ? "dragging" : ""}`}
              >
                <span className="editor-slide-thumb-num">{idx + 1}</span>
                <button
                  type="button"
                  className="editor-slide-thumb-btn"
                  onPointerDown={(e) => handleSlidePointerDown(idx, e)}
                >
                  <div className="editor-thumb-stage">
                    <div className="content-box editor-thumb-content-box">
                      <div className="slide-player">
                        <div className="slide-stage">
                          <SlideView slide={slide} />
                        </div>
                      </div>
                    </div>
                    <SlideSplitImageBox slide={slide} />
                  </div>
                </button>
                <span className="editor-slide-active-indicator" aria-hidden="true" />
              </div>
            );
          })}
        </div>

        <button
          type="button"
          className={`settings-nav-btn editor-add-btn ${activeItem === "add" ? "active" : ""}`}
          onClick={() => onSelectItem("add")}
        >
          <span className="material-symbols-rounded" aria-hidden="true">
            add
          </span>
          <span>Dia toevoegen</span>
        </button>
      </div>

      <div className="settings-nav-group">
        <button
          type="button"
          className="settings-nav-btn"
          onClick={onPlaySlideshow}
        >
          <span className="material-symbols-rounded" aria-hidden="true">
            play_arrow
          </span>
          <span>Afspelen</span>
        </button>
      </div>
    </nav>
  );
}

export function EditorRightToolbar({
  mode,
  slideDuration,
  onChangeSlideDuration,
  onDuplicate,
  onDelete,
  canDelete,
  onOpenWWFile,
  onSaveWWFile,
  onNewPresentation,
  onResetPresentation,
}) {
  const [showDurationPicker, setShowDurationPicker] = useState(false);
  const fileInputRef = useRef(null);

  function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        onOpenWWFile?.(String(ev.target?.result || ""), file.name);
      } catch (err) {
        console.error(err);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  if (mode === "file") {
    return (
      <aside className="editor-right-toolbar">
        <div className="toolbar-group">
          <button
            type="button"
            className="toolbar-btn"
            title=".ww Openen"
            onClick={() => fileInputRef.current?.click()}
          >
            <span className="material-symbols-rounded" aria-hidden="true">
              folder_open
            </span>
          </button>

          <button
            type="button"
            className="toolbar-btn"
            title=".ww Opslaan"
            onClick={onSaveWWFile}
          >
            <span className="material-symbols-rounded" aria-hidden="true">
              save
            </span>
          </button>

          <button
            type="button"
            className="toolbar-btn"
            title="Nieuwe presentatie"
            onClick={onNewPresentation}
          >
            <span className="material-symbols-rounded" aria-hidden="true">
              note_add
            </span>
          </button>

          <button
            type="button"
            className="toolbar-btn"
            title="Voorbeeld herstellen"
            onClick={onResetPresentation}
          >
            <span className="material-symbols-rounded" aria-hidden="true">
              restart_alt
            </span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".ww,.json,application/json"
            style={{ display: "none" }}
            onChange={handleFileChange}
          />
        </div>
      </aside>
    );
  }

  return (
    <aside className="editor-right-toolbar">
      <div className="toolbar-group">
        <button
          type="button"
          className="toolbar-btn"
          title="Dupliceer"
          onClick={onDuplicate}
        >
          <span className="material-symbols-rounded" aria-hidden="true">
            content_copy
          </span>
        </button>

        <button
          type="button"
          className="toolbar-btn"
          title="Verwijder"
          disabled={!canDelete}
          onClick={onDelete}
        >
          <span className="material-symbols-rounded" aria-hidden="true">
            delete
          </span>
        </button>
      </div>
    </aside>
  );
}

export function SlidesEditorContent({
  presentation,
  activeItem,
  onUpdatePresentation,
  onCreateSlideWithTemplate,
  isPlaying,
  onTogglePlay,
  showPreview,
}) {
  const imageInputRef = useRef(null);

  const slides = presentation?.slides || [];

  function updateMetaField(field, value) {
    onUpdatePresentation({
      ...presentation,
      [field]: value,
    });
  }

  function updateSlide(index, changes) {
    const nextSlides = slides.map((s, idx) =>
      idx === index ? { ...s, ...changes } : s
    );
    onUpdatePresentation({
      ...presentation,
      slides: nextSlides,
    });
  }

  function handleImageUpload(index, e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      updateSlide(index, { image: String(ev.target?.result || "") });
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  }

function TemplateThumb({ id }) {
  switch (id) {
    case "watch-big":
      return (
        <svg viewBox="0 0 320 200">
          <rect width="320" height="200" fill="#34925e" />
          <g fill="#080808" fontFamily="Google Sans Flex, sans-serif" fontWeight="340" fontSize="82" textAnchor="middle" dominantBaseline="central" letterSpacing="-4">
            <text x="158" y="54">12</text>
            <text x="102" y="100">9</text>
            <text x="218" y="100">3</text>
            <text x="160" y="148">6</text>
          </g>
          <text x="20" y="182" fill="#080808" fontFamily="Google Sans Flex, sans-serif" fontWeight="700" fontSize="13">ZO 29</text>
          <line x1="160" y1="100" x2="128" y2="74" stroke="#fff" strokeWidth="8.5" strokeLinecap="round" />
          <line x1="160" y1="100" x2="206" y2="68" stroke="#fff" strokeWidth="8.5" strokeLinecap="round" />
          <line x1="160" y1="112" x2="160" y2="30" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
          <circle cx="160" cy="100" r="4.5" fill="#fff" />
        </svg>
      );
    case "watch-embossed":
      return (
        <svg viewBox="0 0 320 200">
          <rect width="320" height="200" fill="#dec3c1" />
          <g fill="#a98380" fontFamily="Google Sans Flex, sans-serif" fontWeight="600" fontSize="28" textAnchor="middle" dominantBaseline="central">
            <text x="160" y="34" opacity="0.48">12</text>
            <text x="196" y="44" opacity="0.86">1</text>
            <text x="220" y="70">2</text>
            <text x="228" y="104" opacity="0.86">3</text>
            <text x="218" y="138" opacity="0.48">4</text>
          </g>
          <line x1="160" y1="100" x2="128" y2="74" stroke="#5c2f2c" strokeWidth="8.5" strokeLinecap="round" />
          <line x1="160" y1="100" x2="208" y2="72" stroke="#5c2f2c" strokeWidth="8.5" strokeLinecap="round" />
          <line x1="160" y1="114" x2="160" y2="30" stroke="#e91e8c" strokeWidth="2" strokeLinecap="round" />
          <circle cx="160" cy="100" r="4.5" fill="#5c2f2c" />
        </svg>
      );
    case "watch-ticks":
      return (
        <svg viewBox="0 0 320 200">
          <rect width="320" height="200" fill="#000" />
          <rect x="20" y="18" width="280" height="164" rx="28" fill="none" stroke="#f59e0b" strokeWidth="10" strokeDasharray="3.5 11" opacity="0.22" />
          <path d="M160 18 H272 A28 28 0 0 1 300 46 V154 A28 28 0 0 1 272 182 H120" fill="none" stroke="#f59e0b" strokeWidth="10" strokeDasharray="3.5 11" />
          <text x="160" y="102" fill="#fff" fontFamily="Google Sans Flex, sans-serif" fontWeight="500" fontSize="54" textAnchor="middle" dominantBaseline="central">20:30</text>
        </svg>
      );
    case "watch-stacked":
      return (
        <svg viewBox="0 0 320 200">
          <rect width="320" height="200" fill="#00e68a" />
          <g fill="#dcfff0" fontFamily="Google Sans Flex, sans-serif" fontWeight="700">
            <text x="22" y="38" fontSize="14">ZO 29</text>
            <text x="22" y="56" fontSize="14">2°</text>
            <text x="22" y="176" fontSize="13">16:38</text>
            <text x="296" y="92" fontSize="82" textAnchor="end" letterSpacing="-3">20</text>
            <text x="296" y="170" fontSize="82" textAnchor="end" letterSpacing="-3">:30</text>
          </g>
        </svg>
      );
    case "dashboard-hub":
      return (
        <svg viewBox="0 0 320 200">
          <rect width="320" height="200" fill="#f8eef2" />
          <g fill="#4a1525" fontFamily="Google Sans Flex, sans-serif">
            <text x="84" y="42" fontSize="13" opacity="0.7">Zo nov</text>
            <text x="84" y="84" fontSize="42" fontWeight="600">29</text>
            <circle cx="204" cy="58" r="30" fill="none" stroke="#4a1525" strokeWidth="2" opacity="0.35" />
            <line x1="204" y1="58" x2="204" y2="38" stroke="#4a1525" strokeWidth="3" strokeLinecap="round" />
            <line x1="204" y1="58" x2="220" y2="58" stroke="#4a1525" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="204" cy="58" r="2.5" fill="#4a1525" />
            <g fontSize="7.5" opacity="0.75" textAnchor="middle">
              <text x="92" y="122">Z M D W D V Z</text>
              <text x="92" y="135">1 2 3 4 5 6 7</text>
              <text x="92" y="147">8 9 10 11 12 13 14</text>
              <text x="92" y="159">15 16 17 18 19 20 21</text>
            </g>
            <circle cx="110" cy="144" r="6" fill="#4a1525" opacity="0.2" />
            <text x="176" y="128" fontSize="12" opacity="0.7">Amsterdam</text>
            <text x="176" y="162" fontSize="34" fontWeight="600">2°</text>
            <text x="176" y="176" fontSize="10" opacity="0.7">Mist</text>
          </g>
        </svg>
      );
    case "weather-detail":
      return (
        <svg viewBox="0 0 320 200">
          <defs>
            <linearGradient id="wdPrev" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2a78d4" />
              <stop offset="100%" stopColor="#89bef0" />
            </linearGradient>
          </defs>
          <rect width="320" height="200" fill="url(#wdPrev)" />
          <text x="20" y="30" fill="#fff" fontFamily="Google Sans Flex, sans-serif" fontSize="12" opacity="0.9">Half bewolkt</text>
          <text x="300" y="32" fill="#fff" fontFamily="Google Sans Flex, sans-serif" fontSize="18" fontWeight="500" textAnchor="end">20:30</text>
          <text x="160" y="106" fill="#fff" fontFamily="Google Sans Flex, sans-serif" fontSize="74" fontWeight="340" textAnchor="middle" opacity="0.78">14°</text>
          <rect x="0" y="148" width="320" height="52" fill="#08101e" opacity="0.28" />
          <g fill="#fff" fontFamily="Google Sans Flex, sans-serif" fontSize="9" textAnchor="middle" opacity="0.9">
            <text x="48" y="172">16:38</text><text x="48" y="184" opacity="0.75">Zonsondergang</text>
            <text x="122" y="172">12 km/u</text><text x="122" y="184" opacity="0.75">Wind</text>
            <text x="196" y="172">82%</text><text x="196" y="184" opacity="0.75">Vochtigheid</text>
            <text x="270" y="172">24</text><text x="270" y="184" opacity="0.75">Luchtkwaliteit</text>
          </g>
        </svg>
      );
    case "title":
      return (
        <svg viewBox="0 0 320 200">
          <rect width="320" height="200" fill="#f4f3ef" />
          <text x="160" y="92" fill="#181816" fontFamily="Google Sans Flex, sans-serif" fontSize="30" fontWeight="700" textAnchor="middle">Titel-dia</text>
          <text x="160" y="122" fill="#181816" fontFamily="Google Sans Flex, sans-serif" fontSize="15" opacity="0.6" textAnchor="middle">Ondertitel van deze dia</text>
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 320 200">
          <rect width="320" height="200" fill="#f4f3ef" />
          <rect x="52" y="34" width="216" height="132" rx="14" fill="#181816" opacity="0.1" />
          <circle cx="116" cy="82" r="14" fill="#181816" opacity="0.3" />
          <path d="M84 144 L136 96 L176 132 L204 108 L236 144 Z" fill="#181816" opacity="0.25" />
        </svg>
      );
  }
}

  // ADD SLIDE: TEMPLATE SELECTION TAB
  if (activeItem === "add") {
    const categories = ["Klok", "Weer", "Tekst", "Afbeelding"];
    return (
      <div className="editor-panel">
        <div className="editor-header">
          <h2>Dia toevoegen</h2>
        </div>

        <div className="m3-settings-list">
          {categories.map((cat) => {
            const items = WW_TEMPLATES.filter((t) => t.category === cat);
            if (items.length === 0) return null;
            return (
              <div className="m3-section" key={cat}>
                <span className="m3-section-title">{cat}</span>
                <div className="m3-group">
                  {items.map((t) => (
                    <div
                      key={t.id}
                      className="m3-row m3-row-interactive"
                      onClick={() => onCreateSlideWithTemplate(t.id)}
                    >
                      <div className="m3-row-text">
                        <span className="m3-row-title">{t.name}</span>
                        <span className="m3-row-subtitle">{t.description}</span>
                      </div>
                      <div className="m3-row-End">
                        <span className="m3-plus-icon" aria-hidden="true">
                          <span className="material-symbols-rounded">add</span>
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // FILE TAB
  if (activeItem === "file" || typeof activeItem !== "number" || !slides[activeItem]) {
    return (
      <div className="editor-panel">
        <div className="editor-header">
          <h2>Bestand</h2>
        </div>

        <div className="m3-settings-list">
          <div className="m3-section">
            <span className="m3-section-title">Presentatie</span>
            <div className="m3-group">
              <label className="m3-row">
                <div className="m3-row-text">
                  <span className="m3-row-title">Titel van presentatie</span>
                  <input
                    type="text"
                    className="m3-inline-input"
                    value={presentation?.title || ""}
                    placeholder="Voer een titel in..."
                    onChange={(e) => updateMetaField("title", e.target.value)}
                  />
                </div>
              </label>

              <label className="m3-row">
                <div className="m3-row-text">
                  <span className="m3-row-title">Auteur</span>
                  <input
                    type="text"
                    className="m3-inline-input"
                    value={presentation?.author || ""}
                    placeholder="Voer auteur of team in..."
                    onChange={(e) => updateMetaField("author", e.target.value)}
                  />
                </div>
              </label>
            </div>
          </div>

          <div className="m3-section">
            <span className="m3-section-title">Afspelen</span>
            <div className="m3-group">
              <div
                className="m3-row m3-row-interactive"
                onClick={onTogglePlay}
                role="switch"
                aria-checked={isPlaying}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onTogglePlay();
                  }
                }}
              >
                <div className="m3-row-text">
                  <span className="m3-row-title">Automatisch afspelen</span>
                </div>

                <div className="m3-row-End">
                  <button
                    type="button"
                    className={`m3-switch ${isPlaying ? "checked" : ""}`}
                    aria-label="Automatisch afspelen"
                    onClick={(e) => {
                      e.stopPropagation();
                      onTogglePlay();
                    }}
                  >
                    <span className="m3-switch-thumb">
                      <span
                        className="material-symbols-rounded"
                        aria-hidden="true"
                      >
                        {isPlaying ? "check" : "close"}
                      </span>
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // SLIDE EDITOR TAB: Literal live WYSIWYG slide view
  const slideIndex = activeItem;
  const slide = slides[slideIndex];

  return (
    <div className="slide-player is-editing-slide">
      <div className="slide-stage">
        <SlideView
          slide={slide}
          editable={true}
          onUpdate={(changes) => updateSlide(slideIndex, changes)}
        />
      </div>
    </div>
  );
}

export const WATCH_COLOR_PRESETS = [
  "#ffffff",
  "#34925e",
  "#15803d",
  "#10b981",
  "#14b8a6",
  "#0ea5e9",
  "#3b82f6",
  "#6366f1",
  "#8b5cf6",
  "#a855f7",
  "#ec4899",
  "#f43f5e",
  "#ef4444",
  "#f97316",
  "#f59e0b",
  "#dec3c1",
  "#d6c7b2",
  "#cbd5e1",
  "#334155",
  "#111111",
];

export const WATCH_ACCENT_PRESETS = [
  "#ffffff",
  "#111111",
  "#e91e8c",
  "#ef4444",
  "#f97316",
  "#eab308",
  "#10b981",
  "#06b6d4",
  "#3b82f6",
  "#8b5cf6",
  "#7a2e2e",
];

function watchLuminance(hex) {
  const clean = String(hex || "#ffffff").replace("#", "");
  const full =
    clean.length === 3
      ? clean.split("").map((c) => c + c).join("")
      : clean.padEnd(6, "0").slice(0, 6);
  const n = parseInt(full, 16) || 0;
  return (
    (0.2126 * ((n >> 16) & 255) +
      0.7152 * ((n >> 8) & 255) +
      0.0722 * (n & 255)) /
    255
  );
}

export function WatchColorRow({ title, presets, value, onPick, resetLabel, onReset }) {
  return (
    <div className="m3-row">
      <div className="m3-row-text">
        <span className="m3-row-title">{title}</span>
        <div className="watch-color-picker-row">
          {presets.map((hex) => (
            <button
              key={hex}
              type="button"
              className={`watch-color-swatch ${value.toLowerCase() === hex.toLowerCase() ? "active" : ""}`}
              style={{ backgroundColor: hex }}
              title={hex}
              onClick={() => onPick(hex)}
            />
          ))}
          {onReset && (
            <button
              type="button"
              className="watch-color-custom-label"
              onClick={onReset}
            >
              <span>{resetLabel || "Automatisch"}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function SlideEditorBottomBar({ slide, onUpdateSlide, isPlaying }) {
  if (!slide) return null;
  const isWatch = false;
  const isBig = false;
  const isWeatherDetail = slide.template === "weather-detail";
  const currentColor = slide.watchColor || "#34925e";
  const lum = watchLuminance(currentColor);
  const autoHand = lum > 0.72 ? "#1b1b1b" : "#ffffff";
  const autoNum = lum < 0.3 ? "#f5f5f5" : "#080808";
  const currentSecondColor = slide.watchSecondColor || autoHand;
  const currentHandColor = slide.watchHandColor || autoHand;
  const currentNumColor = slide.watchNumColor || autoNum;

  return (
    <div className="editor-url-box">
      <div className="m3-settings-list">
        <div className="m3-group">
          {slide.template === "title" && (
            <div className="m3-row">
              <div className="m3-row-text">
                <span className="m3-row-title">Uitlijning</span>
                <div className="weather-test-chips">
                  {[
                    { id: "bottom-left", label: "Linksonder" },
                    { id: "top-left", label: "Linksboven" },
                    { id: "center", label: "Gecentreerd" },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`weather-test-chip ${(slide.titleAlign || "bottom-left") === opt.id ? "active" : ""}`}
                      onClick={() => onUpdateSlide?.({ titleAlign: opt.id })}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {isWeatherDetail && (
            <>
              {[
                { key: "hubTL", label: "Linksboven", def: slide.hubLayout === "modern" ? "calendar" : "date" },
                { key: "hubTR", label: "Rechtsboven", def: "clock" },
                { key: "hubBL", label: "Linksonder", def: slide.hubLayout === "modern" ? "date" : "calendar" },
                { key: "hubBR", label: "Rechtsonder", def: "weather" },
              ].map((corner) => {
                const val = slide[corner.key] || corner.def;
                return (
                  <div className="m3-row" key={corner.key}>
                    <div className="m3-row-text">
                      <span className="m3-row-title">{corner.label}</span>
                      <div className="weather-test-chips">
                        {[
                          { id: "date", label: "Datum" },
                          { id: "clock", label: "Klok" },
                          { id: "calendar", label: "Kalender" },
                          { id: "weather", label: "Weer" },
                          { id: "empty", label: "Leeg" },
                        ].map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            className={`weather-test-chip ${val === opt.id ? "active" : ""}`}
                            onClick={() => onUpdateSlide?.({ [corner.key]: opt.id })}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </>
          )}

          {isWeatherDetail &&
            [
              { key: "showWeatherSunset", label: "Zonsondergang weergeven" },
              { key: "showWeatherWind", label: "Wind weergeven" },
              { key: "showWeatherHumidity", label: "Vochtigheid weergeven" },
              { key: "showWeatherAqi", label: "Luchtkwaliteit weergeven" },
            ].map((item) => {
              const checked = slide[item.key] !== false;
              return (
                <div
                  key={item.key}
                  className="m3-row m3-row-interactive"
                  onClick={() => onUpdateSlide?.({ [item.key]: !checked })}
                  role="switch"
                  aria-checked={checked}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onUpdateSlide?.({ [item.key]: !checked });
                    }
                  }}
                >
                  <div className="m3-row-text">
                    <span className="m3-row-title">{item.label}</span>
                  </div>
                  <div className="m3-row-End">
                    <button
                      type="button"
                      className={`m3-switch ${checked ? "checked" : ""}`}
                      aria-label={item.label}
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateSlide?.({ [item.key]: !checked });
                      }}
                    >
                      <span className="m3-switch-thumb">
                        <span
                          className="material-symbols-rounded"
                          aria-hidden="true"
                        >
                          {checked ? "check" : "close"}
                        </span>
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}

          <label className="m3-row">
            <div className="m3-row-text">
              <span className="m3-row-title">URL</span>
              <input
                type="text"
                className="m3-inline-input"
                value={slide.link || ""}
                placeholder="wachtwijs.app"
                onChange={(e) => onUpdateSlide?.({ link: e.target.value })}
              />
            </div>
          </label>

          {isPlaying && (
            <label className="m3-row">
              <div className="m3-row-text">
                <span className="m3-row-title">Tijd tot volgende dia (seconden)</span>
                <input
                  type="number"
                  min={1}
                  max={600}
                  className="m3-inline-input"
                  value={slide.duration ?? 8}
                  onChange={(e) => {
                    const val = Math.max(1, Number(e.target.value) || 1);
                    onUpdateSlide?.({ duration: val });
                  }}
                />
              </div>
            </label>
          )}
        </div>
      </div>
    </div>
  );
}
