import React, { useEffect, useRef, useState } from "react";
import { BottomSheet, SettingsSection, SettingsRow, SwitchRow, ChipGroup } from "./ui";
import { WIDGET_TYPES, DEFAULT_PAGE_WIDGETS } from "./templates/WidgetsTemplate";

const TEMPLATE_OPTIONS = [
  { id: "title", title: "Megatiteldia", subtitle: "Extra grote titel met optionele ondertitel" },
  { id: "title-small", title: "Titeldia", subtitle: "Kleinere titel met optionele ondertitel" },
  { id: "text", title: "Titel en tekst", subtitle: "Titel met hoofdtekst en markdown" },
  { id: "image", title: "Afbeelding", subtitle: "Alleen een grote afbeelding" },
  { id: "slideshow", title: "Diavoorstelling", subtitle: "Wissel automatisch tussen meerdere foto's" },
  { id: "photo-clock", title: "Foto met tijd", subtitle: "Grote digitale klok over een foto" },
  { id: "clock-hub", title: "Klok & Weer", subtitle: "Datum, analoge/digitale klok en actueel weer" },
  { id: "clock-analog", title: "Analoge klok", subtitle: "Grote grafische of minimalistische analoge klok" },
  { id: "calendar", title: "Kalender", subtitle: "Overzichtelijke maandkalender met live tijd" },
  { id: "widgets", title: "Widgets", subtitle: "2×2 widgets zoals klok, datum, weer en kalender" },
  { id: "weather-detail", title: "Weer", subtitle: "Actueel weerbericht voor je locatie" },
];

const QUICK_BG_COLORS = ["#000000", "#181816", "#f4f3ee", "#ffffff"];

function normalizeSlideshowItems(rawImages) {
  if (!Array.isArray(rawImages)) return [];
  return rawImages
    .map((item, idx) => {
      if (typeof item === "string") {
        const src = item.trim();
        return src ? { id: `img-${idx}-${src.length}`, src, rotation: 0 } : null;
      }
      if (item && typeof item.src === "string" && item.src.trim()) {
        return {
          id: item.id || `img-${idx}`,
          src: item.src.trim(),
          rotation: Number(item.rotation) || 0,
        };
      }
      return null;
    })
    .filter(Boolean);
}

function compressUploadedImage(file, maxSide = 1400, quality = 0.8) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const raw = typeof reader.result === "string" ? reader.result : "";
      if (!raw) return resolve("");
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(raw);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, w, h);
        try {
          resolve(canvas.toDataURL("image/jpeg", quality));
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

export function SlideBottomSheet({
  mode,
  onClose,
  slide,
  intervalSeconds,
  onUpdateSlide,
  onCreateTemplate,
  slides = [],
  currentIndex = 0,
  onSelectSlide,
  onReorderSlides,
  onToggleHideSlide,
}) {
  const imageFileInputRef = useRef(null);
  const slideshowFileInputRef = useRef(null);
  const bodyTextareaRef = useRef(null);
  const lastModeRef = useRef(mode || "edit");
  if (mode) lastModeRef.current = mode;
  const activeMode = mode || lastModeRef.current;
  const [pixabayOpen, setPixabayOpen] = useState(false);
  const [pixabayEnabled, setPixabayEnabled] = useState(false);
  const [pixabayQuery, setPixabayQuery] = useState("");
  const [pixabayResults, setPixabayResults] = useState([]);
  const [pixabayBusy, setPixabayBusy] = useState(false);
  const [mdMenu, setMdMenu] = useState(null);
  const [dragIdx, setDragIdx] = useState(null);
  const [overIdx, setOverIdx] = useState(null);
  const [ssDragIdx, setSsDragIdx] = useState(null);
  const [ssOverIdx, setSsOverIdx] = useState(null);
  const [dropActive, setDropActive] = useState(false);
  const [slideAspect, setSlideAspect] = useState(() => {
    if (typeof window === "undefined") return 16 / 9;
    return Math.max(0.4, Math.min(3.2, window.innerWidth / Math.max(1, window.innerHeight - 52)));
  });

  useEffect(() => {
    if (!mode) return;
    const measureAspect = () => {
      const stage = document.querySelector(".slide-carousel-stage");
      const rect = stage?.getBoundingClientRect();
      const w = rect?.width > 40 ? rect.width : window.innerWidth;
      const h = rect?.height > 40 ? rect.height : Math.max(1, window.innerHeight - 52);
      setSlideAspect(Math.max(0.4, Math.min(3.2, w / h)));
    };
    measureAspect();
    window.addEventListener("resize", measureAspect);
    return () => window.removeEventListener("resize", measureAspect);
  }, [mode]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/version", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled) setPixabayEnabled(Boolean(d?.pixabayEnabled));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setPixabayOpen(false);
    setPixabayQuery("");
    setPixabayResults([]);
    setMdMenu(null);
  }, [slide?.id]);

  useEffect(() => {
    setDragIdx(null);
    setOverIdx(null);
  }, [mode]);

  useEffect(() => {
    const el = bodyTextareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const nextH = Math.min(420, Math.max(110, el.scrollHeight));
    el.style.height = `${nextH}px`;
  }, [slide?.body, slide?.template, mode]);

  useEffect(() => {
    if (!mdMenu) return;
    const close = () => setMdMenu(null);
    window.addEventListener("click", close);
    window.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [mdMenu]);

  function applyMarkdown(prefix, suffix = "", linePrefix = false) {
    const el = bodyTextareaRef.current;
    const fieldKey = (slide?.template || "title") === "text" ? "body" : "subtitle";
    const val = slide?.[fieldKey] || "";
    if (!el) return;
    const start = el.selectionStart ?? val.length;
    const end = el.selectionEnd ?? val.length;

    let nextVal;
    let nextStart;
    let nextEnd;

    if (linePrefix) {
      const lineStart = val.lastIndexOf("\n", start - 1) + 1;
      nextVal = val.slice(0, lineStart) + prefix + val.slice(lineStart);
      nextStart = start + prefix.length;
      nextEnd = end + prefix.length;
    } else {
      const selected = val.slice(start, end);
      const inner = selected || "tekst";
      nextVal = val.slice(0, start) + prefix + inner + suffix + val.slice(end);
      nextStart = start + prefix.length;
      nextEnd = nextStart + inner.length;
    }

    onUpdateSlide({ [fieldKey]: nextVal });
    setMdMenu(null);
    requestAnimationFrame(() => {
      if (!bodyTextareaRef.current) return;
      bodyTextareaRef.current.focus();
      bodyTextareaRef.current.setSelectionRange(nextStart, nextEnd);
    });
  }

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

  async function runPixabaySearch() {
    const q = pixabayQuery.trim();
    if (!q) return;
    setPixabayBusy(true);
    try {
      const res = await fetch(`/api/pixabay-search?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      setPixabayResults(Array.isArray(data?.results) ? data.results : []);
    } catch {
      setPixabayResults([]);
    }
    setPixabayBusy(false);
  }

  const tpl = slide?.template || "title";
  const isImageTpl = tpl === "image";
  const isSlideshowTpl = tpl === "slideshow";
  const isPhotoClockTpl = tpl === "photo-clock";
  const isClockHubTpl = tpl === "clock-hub";
  const isAnalogClockTpl = tpl === "clock-analog";
  const isWidgetsTpl = tpl === "widgets";
  const isTextTpl = tpl === "title" || tpl === "title-small" || tpl === "text";
  const isTitleTpl = isTextTpl;
  const slideshowItems = isSlideshowTpl ? normalizeSlideshowItems(slide?.images) : [];
  const currentFit = isSlideshowTpl ? (slide?.imageFit || "cover") : (slide?.imageFit || "contain");

  async function handleSingleImageFiles(fileList) {
    const file = Array.from(fileList || []).find((f) => f?.type?.startsWith("image/"));
    if (!file) return;
    const dataUrl = await compressUploadedImage(file, 1600, 0.85);
    if (dataUrl) {
      onUpdateSlide({ image: dataUrl, showImage: true });
    }
  }

  async function handleSlideshowFiles(fileList) {
    const files = Array.from(fileList || []).filter((f) => f?.type?.startsWith("image/"));
    if (files.length === 0) return;
    const encoded = [];
    for (const file of files) {
      const src = await compressUploadedImage(file, 1400, 0.8);
      if (src) {
        encoded.push({
          id: `ss-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          src,
          rotation: 0,
        });
      }
    }
    if (encoded.length > 0) {
      onUpdateSlide({ images: [...slideshowItems, ...encoded] });
    }
  }

  function renderBgColorRow(bgKey = "imageBg") {
    const curBg = slide?.[bgKey] || "#000000";
    return (
      <SettingsRow title="Achtergrondkleur (Passend)">
        <div className="img-bg-swatches">
          {QUICK_BG_COLORS.map((hex) => (
            <button
              key={hex}
              type="button"
              className={`img-bg-swatch${curBg.toLowerCase() === hex ? " is-active" : ""}`}
              style={{ background: hex }}
              title={hex}
              aria-label={`Achtergrondkleur ${hex}`}
              onClick={() => onUpdateSlide({ [bgKey]: hex })}
            />
          ))}
          <input
            type="color"
            className="img-bg-picker"
            value={curBg}
            title="Eigen kleur kiezen"
            aria-label="Eigen achtergrondkleur kiezen"
            onChange={(e) => onUpdateSlide({ [bgKey]: e.target.value })}
          />
        </div>
      </SettingsRow>
    );
  }

  const sheetInputStyle = {
    width: "100%",
    boxSizing: "border-box",
    background: "transparent",
    color: "var(--box-fg, #000000)",
    border: "none",
    padding: "4px 0",
    fontFamily: "inherit",
    fontSize: 15,
    outline: "none",
  };

  const sheetTitle =
    activeMode === "edit"
      ? "Pagina bewerken"
      : activeMode === "reorder"
        ? "Pagina's ordenen"
        : "Nieuwe pagina";

  return (
    <>
      <BottomSheet
        open={Boolean(mode)}
        onClose={onClose}
        title={sheetTitle}
        maxWidth={560}
      >
        {activeMode === "edit" && slide && (
          <div className="m3-settings-list" style={{ "--slide-aspect": String(slideAspect) }}>
            {isTitleTpl && (
              <div className="m3-section">
                <span className="m3-section-title">Tekst</span>
                <div className="m3-group">
                  {(tpl === "title" || tpl === "title-small" || tpl === "text") && (
                    <div className="m3-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
                      <span className="m3-row-title">Formaat</span>
                      <div className="weather-test-chips">
                        {[
                          { id: "title-small", label: "Titeldia" },
                          { id: "title", label: "Megatiteldia" },
                          { id: "text", label: "Titel en tekst" },
                        ].map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            className={`weather-test-chip ${tpl === opt.id ? "active" : ""}`}
                            onClick={() => {
                              const patch = { template: opt.id };
                              if (opt.id === "text" && tpl !== "text" && !slide.body && slide.subtitle) {
                                patch.body = slide.subtitle;
                              } else if (opt.id !== "text" && tpl === "text" && !slide.subtitle && slide.body) {
                                patch.subtitle = slide.body;
                              }
                              onUpdateSlide(patch);
                            }}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="m3-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
                    <span className="m3-row-title">Titel</span>
                    <input
                      type="text"
                      style={sheetInputStyle}
                      value={slide.title || ""}
                      onChange={(e) => onUpdateSlide({ title: e.target.value })}
                      placeholder="Titel van de dia"
                    />
                  </div>

                  {(tpl === "title" || tpl === "title-small" || tpl === "text") && (
                    <div className="m3-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 6, position: "relative" }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                        <span className="m3-row-title">{tpl === "text" ? "Tekst" : "Ondertitel"}</span>
                        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                          {[
                            { label: "B", title: "Vet", action: () => applyMarkdown("**", "**"), bold: true },
                            { label: "I", title: "Cursief", action: () => applyMarkdown("*", "*"), italic: true },
                            { label: "S", title: "Doorstrepen", action: () => applyMarkdown("~~", "~~"), strike: true },
                            { label: "Lijst", title: "Opsomming", action: () => applyMarkdown("- ", "", true) },
                            { label: "Citaat", title: "Citaat", action: () => applyMarkdown("> ", "", true) },
                            { label: "-#", title: "Halve tekstgrootte", action: () => applyMarkdown("-# ", "", true) },
                            { label: "<groet>", title: "Groet invoegen", action: () => applyMarkdown("<groet>", "") },
                          ].map((btn) => (
                            <button
                              key={btn.label}
                              type="button"
                              title={btn.title}
                              className="weather-test-chip"
                              style={{
                                padding: "3px 8px",
                                fontSize: 12,
                                fontWeight: btn.bold ? 700 : 500,
                                fontStyle: btn.italic ? "italic" : "normal",
                                textDecoration: btn.strike ? "line-through" : "none",
                              }}
                              onMouseDown={(e) => {
                                e.preventDefault();
                                btn.action();
                              }}
                            >
                              {btn.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <textarea
                        ref={bodyTextareaRef}
                        rows={4}
                        style={{ ...sheetInputStyle, resize: "none", overflowY: "auto", minHeight: 110, maxHeight: 420 }}
                        value={(tpl === "text" ? slide.body : slide.subtitle) || ""}
                        onChange={(e) =>
                          onUpdateSlide(tpl === "text" ? { body: e.target.value } : { subtitle: e.target.value })
                        }
                        onContextMenu={(e) => {
                          e.preventDefault();
                          setMdMenu({ x: e.clientX, y: e.clientY });
                        }}
                        placeholder="Tekst op de dia (ondersteunt markdown & <groet>, rechtermuisklik voor opmaak)"
                      />
                      {mdMenu && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          style={{
                            position: "fixed",
                            top: Math.min(mdMenu.y, window.innerHeight - 260),
                            left: Math.min(mdMenu.x, window.innerWidth - 190),
                            zIndex: 9999,
                            background: "var(--surface-container-high, #2b2b2b)",
                            color: "var(--on-surface, #fff)",
                            border: "1px solid rgba(255,255,255,0.14)",
                            borderRadius: 12,
                            padding: 6,
                            minWidth: 175,
                            boxShadow: "0 10px 30px rgba(0,0,0,0.45)",
                            display: "flex",
                            flexDirection: "column",
                            gap: 2,
                          }}
                        >
                          {[
                            { label: "Vet (**...**)", action: () => applyMarkdown("**", "**") },
                            { label: "Cursief (*...*)", action: () => applyMarkdown("*", "*") },
                            { label: "Doorstrepen (~~...~~)", action: () => applyMarkdown("~~", "~~") },
                            { label: "Markeren (==...==)", action: () => applyMarkdown("==", "==") },
                            { label: "Lijst (- )", action: () => applyMarkdown("- ", "", true) },
                            { label: "Citaat (> )", action: () => applyMarkdown("> ", "", true) },
                            { label: "Klein (-# )", action: () => applyMarkdown("-# ", "", true) },
                            { label: "Groet (<groet>)", action: () => applyMarkdown("<groet>", "") },
                          ].map((item) => (
                            <button
                              key={item.label}
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                item.action();
                              }}
                              style={{
                                textAlign: "left",
                                background: "transparent",
                                border: "none",
                                color: "inherit",
                                padding: "7px 10px",
                                borderRadius: 8,
                                fontSize: 13,
                                cursor: "pointer",
                              }}
                            >
                              {item.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {(tpl === "title" || tpl === "title-small") && (
                    <div className="m3-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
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
                            onClick={() => onUpdateSlide({ titleAlign: opt.id })}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {(isImageTpl || isPhotoClockTpl) && (
              <>
                <SettingsSection title="Afbeelding">
                  <input
                    ref={imageFileInputRef}
                    type="file"
                    accept="image/*"
                    style={{ display: "none" }}
                    onChange={(e) => {
                      handleSingleImageFiles(e.target.files);
                      e.target.value = "";
                    }}
                  />
                  {slide.image ? (
                    <div
                      className={`img-editor-card${dropActive ? " is-drop-active" : ""}`}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDropActive(true);
                      }}
                      onDragLeave={() => setDropActive(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDropActive(false);
                        handleSingleImageFiles(e.dataTransfer?.files);
                      }}
                    >
                      <div
                        className="img-editor-preview"
                        style={{ backgroundColor: currentFit === "contain" ? (slide.imageBg || "#000000") : "#000000" }}
                        onClick={() => imageFileInputRef.current?.click()}
                        title="Klik om de afbeelding te vervangen"
                      >
                        <img
                          src={slide.image}
                          alt=""
                          draggable={false}
                          style={{
                            objectFit: currentFit === "cover" ? "cover" : "contain",
                            transform: slide.imageRotation ? `rotate(${Number(slide.imageRotation)}deg)` : undefined,
                          }}
                        />
                      </div>
                      <div className="img-editor-bar">
                        <button
                          type="button"
                          className="m3-row-action-btn"
                          onClick={() => imageFileInputRef.current?.click()}
                        >
                          Vervangen
                        </button>
                        <div className="store-m3-actions">
                          <button
                            type="button"
                            className="store-icon-action"
                            title="90° draaien"
                            aria-label="90° draaien"
                            onClick={() =>
                              onUpdateSlide({
                                imageRotation: ((Number(slide.imageRotation) || 0) + 90) % 360,
                              })
                            }
                          >
                            <span className="material-symbols-rounded" aria-hidden="true">
                              rotate_right
                            </span>
                          </button>
                          <button
                            type="button"
                            className="store-icon-action is-danger"
                            title="Afbeelding verwijderen"
                            aria-label="Afbeelding verwijderen"
                            onClick={() => onUpdateSlide({ image: "", showImage: false, imageRotation: 0 })}
                          >
                            <span className="material-symbols-rounded" aria-hidden="true">
                              delete
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className={`img-editor-dropzone${dropActive ? " is-drop-active" : ""}`}
                      onClick={() => imageFileInputRef.current?.click()}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDropActive(true);
                      }}
                      onDragLeave={() => setDropActive(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDropActive(false);
                        handleSingleImageFiles(e.dataTransfer?.files);
                      }}
                    >
                      <span className="material-symbols-rounded" aria-hidden="true">
                        add_photo_alternate
                      </span>
                      <strong>Afbeelding kiezen</strong>
                      <span>Klik hier of sleep een foto in dit vak</span>
                    </button>
                  )}
                </SettingsSection>

                {!isPhotoClockTpl && (
                <SettingsSection title="Weergave">
                  <SettingsRow title="Weergave" stacked>
                    <ChipGroup
                      options={[
                        { id: "contain", label: "Passend" },
                        { id: "cover", label: "Vullend" },
                      ]}
                      value={currentFit}
                      onChange={(id) => onUpdateSlide({ imageFit: id })}
                    />
                  </SettingsRow>
                  {currentFit === "contain" && renderBgColorRow("imageBg")}
                </SettingsSection>
                )}
              </>
            )}

            {isPhotoClockTpl && (
              <SettingsSection title="Onderschrift">
                <SettingsRow title="Titel (optioneel)" stacked>
                  <input
                    type="text"
                    style={sheetInputStyle}
                    value={slide.title || ""}
                    onChange={(e) => onUpdateSlide({ title: e.target.value })}
                    placeholder="Bijv. Zomer 2026"
                  />
                </SettingsRow>
                <SettingsRow title="Ondertitel (optioneel)" stacked>
                  <input
                    type="text"
                    style={sheetInputStyle}
                    value={slide.subtitle || ""}
                    onChange={(e) => onUpdateSlide({ subtitle: e.target.value })}
                    placeholder="Optionele extra tekst"
                  />
                </SettingsRow>
              </SettingsSection>
            )}

            {isAnalogClockTpl && (
              <SettingsSection title="Analoge klok">
                <SettingsRow title="Stijl" stacked>
                  <ChipGroup
                    options={[
                      { id: "graphic", label: "Grafisch (12·3·6·9)" },
                      { id: "minimal", label: "Minimalistisch" },
                    ]}
                    value={slide.clockStyle || "graphic"}
                    onChange={(id) => onUpdateSlide({ clockStyle: id })}
                  />
                </SettingsRow>
              </SettingsSection>
            )}

            {(() => {
              const renderWidgetListEditor = (list, onChangeList) => {
                const items = Array.isArray(list) ? list : [];
                const addWidget = (type) => {
                  const newItem = {
                    id: `w-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                    type,
                    ...(type === "weather" ? { location: "Amsterdam" } : {}),
                    ...(type === "note" ? { title: "Notitie", text: "" } : {}),
                  };
                  onChangeList([...items, newItem]);
                };
                const updateItem = (idx, patch) => {
                  onChangeList(items.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
                };
                const moveItem = (idx, dir) => {
                  const target = idx + dir;
                  if (target < 0 || target >= items.length) return;
                  const next = [...items];
                  const [moved] = next.splice(idx, 1);
                  next.splice(target, 0, moved);
                  onChangeList(next);
                };
                const removeItem = (idx) => {
                  onChangeList(items.filter((_, i) => i !== idx));
                };

                return (
                  <>
                    <SettingsRow title="Widget toevoegen" stacked>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                        {WIDGET_TYPES.map((wt) => (
                          <button
                            key={wt.type}
                            type="button"
                            className="weather-test-chip"
                            onClick={() => addWidget(wt.type)}
                            style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
                          >
                            <span className="material-symbols-rounded" style={{ fontSize: 16 }}>
                              {wt.icon}
                            </span>
                            + {wt.label}
                          </button>
                        ))}
                      </div>
                    </SettingsRow>
                    {items.map((w, idx) => {
                      const meta = WIDGET_TYPES.find((t) => t.type === w.type) || WIDGET_TYPES[0];
                      return (
                        <SettingsRow
                          key={w.id || idx}
                          title={meta.label}
                          stacked={w.type === "weather" || w.type === "note" || w.type === "ha-action"}
                          action={
                            <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                              <button
                                type="button"
                                className="icon-btn"
                                title="Omhoog"
                                disabled={idx === 0}
                                onClick={() => moveItem(idx, -1)}
                              >
                                <span className="material-symbols-rounded">arrow_upward</span>
                              </button>
                              <button
                                type="button"
                                className="icon-btn"
                                title="Omlaag"
                                disabled={idx === items.length - 1}
                                onClick={() => moveItem(idx, 1)}
                              >
                                <span className="material-symbols-rounded">arrow_downward</span>
                              </button>
                              <button
                                type="button"
                                className="icon-btn"
                                title="Verwijderen"
                                onClick={() => removeItem(idx)}
                              >
                                <span className="material-symbols-rounded">delete</span>
                              </button>
                            </div>
                          }
                        >
                          {w.type === "weather" && (
                            <input
                              type="text"
                              style={sheetInputStyle}
                              value={w.location || ""}
                              onChange={(e) => updateItem(idx, { location: e.target.value })}
                              placeholder="Stad (bijv. Amsterdam)"
                            />
                          )}
                          {w.type === "note" && (
                            <div style={{ display: "flex", flexDirection: "column", gap: 6, width: "100%" }}>
                              <input
                                type="text"
                                style={sheetInputStyle}
                                value={w.title || ""}
                                onChange={(e) => updateItem(idx, { title: e.target.value })}
                                placeholder="Titel"
                              />
                              <input
                                type="text"
                                style={sheetInputStyle}
                                value={w.text || ""}
                                onChange={(e) => updateItem(idx, { text: e.target.value })}
                                placeholder="Tekst"
                              />
                            </div>
                          )}
                          {w.type === "ha-action" && (
                            <div style={{ display: "flex", flexDirection: "column", gap: 6, width: "100%" }}>
                              <input
                                type="text"
                                style={sheetInputStyle}
                                value={w.entityId || ""}
                                onChange={(e) => updateItem(idx, { entityId: e.target.value })}
                                placeholder="Bijv. light.woonkamer of scene.avond"
                              />
                              <input
                                type="text"
                                style={sheetInputStyle}
                                value={w.label || ""}
                                onChange={(e) => updateItem(idx, { label: e.target.value })}
                                placeholder="Naam (optioneel)"
                              />
                            </div>
                          )}
                        </SettingsRow>
                      );
                    })}
                  </>
                );
              };

              if (!isWidgetsTpl) return null;
              const pageWidgets = Array.isArray(slide.widgets) ? slide.widgets : DEFAULT_PAGE_WIDGETS;
              return (
                <SettingsSection title="Widgets">
                  {renderWidgetListEditor(pageWidgets, (next) => onUpdateSlide({ widgets: next }))}
                </SettingsSection>
              );
            })()}

            {isClockHubTpl && (
              <SettingsSection title="Klok & Weer">
                <SettingsRow title="Stad" stacked>
                  <input
                    type="text"
                    style={sheetInputStyle}
                    value={slide.location || ""}
                    onChange={(e) => onUpdateSlide({ location: e.target.value })}
                    placeholder="Bijv. Amsterdam"
                  />
                </SettingsRow>
                <SettingsRow title="Land" stacked>
                  <input
                    type="text"
                    style={sheetInputStyle}
                    value={slide.country || ""}
                    onChange={(e) => onUpdateSlide({ country: e.target.value })}
                    placeholder="Bijv. Nederland"
                  />
                </SettingsRow>
                <SettingsRow title="Onderschrift onder tijd (optioneel)" stacked>
                  <input
                    type="text"
                    style={sheetInputStyle}
                    value={slide.title || ""}
                    onChange={(e) => onUpdateSlide({ title: e.target.value })}
                    placeholder="Bijv. Woonkamer"
                  />
                </SettingsRow>
              </SettingsSection>
            )}

            {isSlideshowTpl && (
              <>
                <SettingsSection title={`Foto's (${slideshowItems.length})`}>
                  <input
                    ref={slideshowFileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    style={{ display: "none" }}
                    onChange={(e) => {
                      handleSlideshowFiles(e.target.files);
                      e.target.value = "";
                    }}
                  />
                  {slideshowItems.length === 0 ? (
                    <button
                      type="button"
                      className={`img-editor-dropzone${dropActive ? " is-drop-active" : ""}`}
                      onClick={() => slideshowFileInputRef.current?.click()}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDropActive(true);
                      }}
                      onDragLeave={() => setDropActive(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDropActive(false);
                        handleSlideshowFiles(e.dataTransfer?.files);
                      }}
                    >
                      <span className="material-symbols-rounded" aria-hidden="true">
                        add_photo_alternate
                      </span>
                      <strong>Foto&apos;s toevoegen</strong>
                      <span>Kies één of meerdere afbeeldingen of sleep ze hierheen</span>
                    </button>
                  ) : (
                    <div
                      className={`ss-editor-grid${dropActive ? " is-drop-active" : ""}`}
                      onDragOver={(e) => {
                        if (ssDragIdx !== null) return;
                        e.preventDefault();
                        setDropActive(true);
                      }}
                      onDragLeave={() => setDropActive(false)}
                      onDrop={(e) => {
                        if (ssDragIdx !== null) return;
                        e.preventDefault();
                        setDropActive(false);
                        handleSlideshowFiles(e.dataTransfer?.files);
                      }}
                    >
                      {slideshowItems.map((item, idx) => (
                        <div
                          key={item.id}
                          draggable
                          className={`ss-thumb${ssDragIdx === idx ? " is-dragging" : ""}${ssOverIdx === idx && ssDragIdx !== null && ssDragIdx !== idx ? " is-over" : ""}`}
                          style={{ backgroundColor: currentFit === "contain" ? (slide.imageBg || "#000000") : "#111" }}
                          onDragStart={(e) => {
                            setSsDragIdx(idx);
                            e.dataTransfer.effectAllowed = "move";
                          }}
                          onDragOver={(e) => {
                            if (ssDragIdx === null) return;
                            e.preventDefault();
                            if (ssOverIdx !== idx) setSsOverIdx(idx);
                          }}
                          onDrop={(e) => {
                            if (ssDragIdx === null) return;
                            e.preventDefault();
                            e.stopPropagation();
                            if (ssDragIdx !== idx) {
                              const next = [...slideshowItems];
                              const [moved] = next.splice(ssDragIdx, 1);
                              next.splice(idx, 0, moved);
                              onUpdateSlide({ images: next });
                            }
                            setSsDragIdx(null);
                            setSsOverIdx(null);
                          }}
                          onDragEnd={() => {
                            setSsDragIdx(null);
                            setSsOverIdx(null);
                          }}
                        >
                          <img
                            src={item.src}
                            alt=""
                            draggable={false}
                            style={{
                              objectFit: currentFit === "cover" ? "cover" : "contain",
                              transform: item.rotation ? `rotate(${Number(item.rotation)}deg)` : undefined,
                            }}
                          />
                          <span className="ss-thumb-index">{idx + 1}</span>
                          <div className="ss-thumb-actions">
                            <button
                              type="button"
                              className="ss-thumb-btn"
                              title="90° draaien"
                              aria-label="90° draaien"
                              onClick={(e) => {
                                e.stopPropagation();
                                const next = slideshowItems.map((it, i) =>
                                  i === idx ? { ...it, rotation: ((Number(it.rotation) || 0) + 90) % 360 } : it
                                );
                                onUpdateSlide({ images: next });
                              }}
                            >
                              <span className="material-symbols-rounded" aria-hidden="true">
                                rotate_right
                              </span>
                            </button>
                            <button
                              type="button"
                              className="ss-thumb-btn is-danger"
                              title="Foto verwijderen"
                              aria-label="Foto verwijderen"
                              onClick={(e) => {
                                e.stopPropagation();
                                const next = slideshowItems.filter((_, i) => i !== idx);
                                onUpdateSlide({ images: next });
                              }}
                            >
                              <span className="material-symbols-rounded" aria-hidden="true">
                                close
                              </span>
                            </button>
                          </div>
                        </div>
                      ))}

                      <button
                        type="button"
                        className="ss-add-tile"
                        onClick={() => slideshowFileInputRef.current?.click()}
                        title="Meer foto's toevoegen"
                      >
                        <span className="material-symbols-rounded" aria-hidden="true">
                          add
                        </span>
                        <span>Toevoegen</span>
                      </button>
                    </div>
                  )}
                </SettingsSection>

                <SettingsSection title="Diavoorstelling">
                  <SettingsRow title="Snelheid" stacked>
                    <ChipGroup
                      options={[
                        { id: 4, label: "4 sec" },
                        { id: 8, label: "8 sec" },
                        { id: 15, label: "15 sec" },
                        { id: 30, label: "30 sec" },
                        { id: 60, label: "60 sec" },
                      ]}
                      value={Number(slide.slideshowInterval) || 8}
                      onChange={(id) => onUpdateSlide({ slideshowInterval: Number(id) })}
                    />
                  </SettingsRow>

                  <SettingsRow title="Overgang" stacked>
                    <ChipGroup
                      options={[
                        { id: "fade", label: "Vervagen" },
                        { id: "zoom", label: "Inzoomen" },
                        { id: "slide", label: "Schuiven" },
                      ]}
                      value={slide.slideshowTransition || "fade"}
                      onChange={(id) => onUpdateSlide({ slideshowTransition: id })}
                    />
                  </SettingsRow>

                  <SwitchRow
                    title="Willekeurige volgorde"
                    subtitle="Toon de foto's door elkaar"
                    checked={Boolean(slide.slideshowShuffle)}
                    onChange={(val) => onUpdateSlide({ slideshowShuffle: val })}
                  />

                  <SettingsRow title="Weergave" stacked>
                    <ChipGroup
                      options={[
                        { id: "cover", label: "Vullend" },
                        { id: "contain", label: "Passend" },
                      ]}
                      value={currentFit}
                      onChange={(id) => onUpdateSlide({ imageFit: id })}
                    />
                  </SettingsRow>

                  {currentFit === "contain" && renderBgColorRow("imageBg")}
                </SettingsSection>
              </>
            )}

            {(tpl === "title" || tpl === "title-small" || tpl === "text") && (
              <div className="m3-section">
                <span className="m3-section-title">Afbeelding</span>
                <div className="m3-group">
                  {(tpl === "title" || tpl === "title-small" || tpl === "text") && (
                    <div className="m3-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
                      <span className="m3-row-title">Afbeelding</span>
                      <div className="weather-test-chips">
                        {[
                          { id: "none", label: "Geen" },
                          { id: "left", label: "Links" },
                          { id: "right", label: "Rechts" },
                        ].map((opt) => {
                          const cur = slide.showImage || slide.image ? (slide.imagePosition === "left" ? "left" : "right") : "none";
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              className={`weather-test-chip ${cur === opt.id ? "active" : ""}`}
                              onClick={() => {
                                if (opt.id === "none") {
                                  onUpdateSlide({ showImage: false, image: "" });
                                } else {
                                  onUpdateSlide({ showImage: true, imagePosition: opt.id });
                                }
                              }}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {(isImageTpl || slide.showImage || slide.image) && (
                    <>
                      <div className="m3-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
                        <span className="m3-row-title">URL</span>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <input
                            type="url"
                            style={{ ...sheetInputStyle, flex: 1, minWidth: 0 }}
                            value={slide.image || ""}
                            onChange={(e) => onUpdateSlide({ image: e.target.value, showImage: true })}
                            placeholder="https://... of kies rechts"
                          />
                          {pixabayEnabled && (
                            <button
                              type="button"
                              className="weather-test-chip"
                              style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", padding: "6px 10px" }}
                              title="Afbeelding zoeken van Pixabay"
                              onClick={() => setPixabayOpen(true)}
                            >
                              <span className="material-symbols-rounded" style={{ fontSize: 18 }}>
                                search
                              </span>
                            </button>
                          )}
                          <button
                            type="button"
                            className="weather-test-chip"
                            style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", padding: "6px 10px" }}
                            title="Afbeelding uploaden"
                            onClick={() => imageFileInputRef.current?.click()}
                          >
                            <span className="material-symbols-rounded" style={{ fontSize: 18 }}>
                              upload
                            </span>
                          </button>
                          <button
                            type="button"
                            className="weather-test-chip"
                            style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", padding: "6px 10px" }}
                            title="90° draaien"
                            onClick={() =>
                              onUpdateSlide({
                                imageRotation: ((Number(slide.imageRotation) || 0) + 90) % 360,
                              })
                            }
                          >
                            <span className="material-symbols-rounded" style={{ fontSize: 18 }}>
                              rotate_right
                            </span>
                          </button>
                          <input
                            ref={imageFileInputRef}
                            type="file"
                            accept="image/*"
                            style={{ display: "none" }}
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              e.target.value = "";
                              if (!file) return;
                              const reader = new FileReader();
                              reader.onload = () => {
                                const raw = typeof reader.result === "string" ? reader.result : "";
                                if (!raw) return;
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
                                  if (!ctx) {
                                    onUpdateSlide({ image: raw, showImage: true });
                                    return;
                                  }
                                  ctx.drawImage(img, 0, 0, w, h);
                                  try {
                                    onUpdateSlide({ image: canvas.toDataURL("image/jpeg", 0.85), showImage: true });
                                  } catch {
                                    onUpdateSlide({ image: raw, showImage: true });
                                  }
                                };
                                img.onerror = () => onUpdateSlide({ image: raw, showImage: true });
                                img.src = raw;
                              };
                              reader.readAsDataURL(file);
                            }}
                          />
                        </div>
                      </div>
                      <div className="m3-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
                        <span className="m3-row-title">Weergave</span>
                        <div className="weather-test-chips">
                          {[
                            { id: "contain", label: "Passend" },
                            { id: "cover", label: "Vullend (rand tot rand)" },
                          ].map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              className={`weather-test-chip ${(slide.imageFit || "contain") === opt.id ? "active" : ""}`}
                              onClick={() => onUpdateSlide({ imageFit: opt.id })}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      {(slide.imageFit || "contain") === "contain" && (
                        <div className="m3-row">
                          <div className="m3-row-text">
                            <span className="m3-row-title">Achtergrondkleur (Passend)</span>
                          </div>
                          <div className="m3-row-End" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <input
                              type="color"
                              value={slide.imageBg || "#000000"}
                              onChange={(e) => onUpdateSlide({ imageBg: e.target.value })}
                              style={{ width: 34, height: 34, border: "none", borderRadius: 8, background: "transparent", cursor: "pointer" }}
                            />
                            {slide.imageBg && slide.imageBg !== "#000000" && (
                              <button
                                type="button"
                                className="weather-test-chip"
                                onClick={() => onUpdateSlide({ imageBg: "#000000" })}
                              >
                                Reset
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                      {(tpl === "title" || tpl === "title-small" || tpl === "text") && (
                        <div className="m3-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <span className="m3-row-title">Maximale breedte</span>
                            <span style={{ fontSize: 13, opacity: 0.75 }}>{Number(slide.imageMaxWidth) || 50}%</span>
                          </div>
                          <input
                            type="range"
                            min="20"
                            max="50"
                            step="1"
                            value={Number(slide.imageMaxWidth) || 50}
                            onChange={(e) => onUpdateSlide({ imageMaxWidth: Number(e.target.value) })}
                            style={{ width: "100%", accentColor: "var(--accent, #2563eb)" }}
                          />
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}

            {(isTitleTpl) && (
              <div className="m3-section">
                <span className="m3-section-title">Achtergrond</span>
                <div className="m3-group">
                  <div className="m3-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
                    <span className="m3-row-title">Icoon (Google Material)</span>
                    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <input
                        type="text"
                        style={{ ...sheetInputStyle, flex: 1 }}
                        value={slide.bgIcon || ""}
                        onChange={(e) => onUpdateSlide({ bgIcon: e.target.value })}
                        placeholder="Bijv. waving_hand, school, coffee, star"
                      />
                      <a
                        href={
                          (slide.bgIcon || "").trim()
                            ? `https://fonts.google.com/icons?icon.query=${encodeURIComponent(slide.bgIcon.trim())}`
                            : "https://fonts.google.com/icons"
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="weather-test-chip"
                        title="Zoek icoon op Google Fonts"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          padding: "8px 10px",
                          textDecoration: "none",
                          flexShrink: 0,
                        }}
                      >
                        <span className="material-symbols-rounded" style={{ fontSize: 18 }}>search</span>
                      </a>
                    </div>
                  </div>
                  {(slide.bgIcon || "").trim() && (
                    <div className="m3-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
                      <span className="m3-row-title">Animatie</span>
                      <div className="weather-test-chips">
                        {[
                          { id: "float", label: "Zweven" },
                          { id: "drift", label: "Drijven" },
                          { id: "pulse", label: "Pulseren" },
                          { id: "orbit", label: "Draaien" },
                          { id: "rain", label: "Regen" },
                        ].map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            className={`weather-test-chip ${(slide.bgIconAnimation || "float") === opt.id ? "active" : ""}`}
                            onClick={() => onUpdateSlide({ bgIconAnimation: opt.id })}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {!isImageTpl && !isSlideshowTpl && (
            <div className="m3-section">
              <span className="m3-section-title">Thema</span>
              <div className="m3-group">
                {[
                  { key: "slideBg", label: "Achtergrondkleur", def: "#f4f3ee" },
                  { key: "slideText", label: "Tekstkleur", def: "#181816" },
                  { key: "slideAccent", label: "Accentkleur", def: "#2563eb" },
                ].map((c) => (
                  <div className="m3-row" key={c.key} style={{ justifyContent: "space-between" }}>
                    <span className="m3-row-title">{c.label}</span>
                    <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                      <input
                        type="color"
                        value={slide[c.key] || c.def}
                        onChange={(e) => onUpdateSlide({ [c.key]: e.target.value })}
                        style={{ width: 32, height: 28, border: "none", background: "transparent", padding: 0, cursor: "pointer" }}
                      />
                      {slide[c.key] && (
                        <button
                          type="button"
                          className="weather-test-chip"
                          onClick={() => onUpdateSlide({ [c.key]: "" })}
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                <div className="m3-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
                  <span className="m3-row-title">Lettertype</span>
                  <div className="weather-test-chips">
                    {[
                      { id: "", label: "Standaard" },
                      { id: "sans", label: "Sans Flex" },
                      { id: "serif", label: "Fraunces" },
                      { id: "dm", label: "DM Sans" },
                    ].map((opt) => (
                      <button
                        key={opt.id || "default"}
                        type="button"
                        className={`weather-test-chip ${(slide.slideFont || "") === opt.id ? "active" : ""}`}
                        onClick={() => onUpdateSlide({ slideFont: opt.id })}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            )}
          </div>
        )}

        {activeMode === "add" && (
          <div className="m3-settings-list">
            {[
              {
                label: "Tekst",
                items: TEMPLATE_OPTIONS.filter((t) => t.id === "title" || t.id === "title-small" || t.id === "text"),
              },
              {
                label: "Afbeelding",
                items: TEMPLATE_OPTIONS.filter((t) => t.id === "image" || t.id === "slideshow"),
              },
              {
                label: "Klok & Widgets",
                items: TEMPLATE_OPTIONS.filter((t) =>
                  t.id === "photo-clock" ||
                  t.id === "clock-hub" ||
                  t.id === "clock-analog" ||
                  t.id === "calendar" ||
                  t.id === "widgets"
                ),
              },
              {
                label: "Overige",
                items: TEMPLATE_OPTIONS.filter((t) => t.id === "weather-detail"),
              },
            ].map((group) => (
              <div className="m3-section" key={group.label}>
                <span className="m3-section-title">{group.label}</span>
                <div className="m3-group">
                  {group.items.map((tplOpt) => (
                    <button
                      key={tplOpt.id}
                      type="button"
                      className="m3-row m3-row-interactive"
                      style={{
                        width: "100%",
                        textAlign: "left",
                        border: "none",
                        color: "inherit",
                        fontFamily: "inherit",
                        cursor: "pointer",
                      }}
                      onClick={() => onCreateTemplate(tplOpt.id)}
                    >
                      <div className="m3-row-text">
                        <span className="m3-row-title">{tplOpt.title}</span>
                        <span className="m3-row-subtitle">{tplOpt.subtitle}</span>
                      </div>
                      <div className="m3-row-End">
                        <span className="material-symbols-rounded" aria-hidden="true">
                          add
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {activeMode === "reorder" && (
          <div className="m3-settings-list" style={{ overflowY: "auto", paddingRight: 4 }}>
            <div className="m3-section">
              <div className="m3-group">
                {slides.map((s, idx) => {
                  const tplMeta = TEMPLATE_OPTIONS.find((t) => t.id === (s.template || "title"));
                  const isCurrent = idx === currentIndex;
                  const isDragging = dragIdx === idx;
                  const isOver = overIdx === idx && dragIdx !== null && dragIdx !== idx;
                  const displayTitle = (s.title || "").trim() || tplMeta?.title || `Dia ${idx + 1}`;
                  const roundBtnStyle = {
                    width: 32,
                    height: 32,
                    padding: 0,
                    border: "none",
                    borderRadius: "999px",
                    background: "rgba(128, 128, 128, 0.14)",
                    color: "inherit",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                  };
                  return (
                    <div
                      key={s.id || idx}
                      className="m3-row m3-row-interactive"
                      draggable
                      onDragStart={(e) => {
                        setDragIdx(idx);
                        e.dataTransfer.effectAllowed = "move";
                        try { e.dataTransfer.setData("text/plain", String(idx)); } catch {}
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (overIdx !== idx) setOverIdx(idx);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (dragIdx !== null && dragIdx !== idx) {
                          onReorderSlides?.(dragIdx, idx);
                        }
                        setDragIdx(null);
                        setOverIdx(null);
                      }}
                      onDragEnd={() => {
                        setDragIdx(null);
                        setOverIdx(null);
                      }}
                      onClick={() => onSelectSlide?.(idx)}
                      style={{
                        gap: 10,
                        background: isCurrent
                          ? "color-mix(in srgb, var(--accent, #2563eb) 12%, transparent)"
                          : undefined,
                        outline: isOver ? "2px solid var(--accent, #2563eb)" : "none",
                        opacity: isDragging ? 0.45 : 1,
                        cursor: "grab",
                      }}
                    >
                      <span className="material-symbols-rounded" style={{ fontSize: 20, opacity: 0.6, flexShrink: 0 }} aria-hidden="true">
                        drag_indicator
                      </span>
                      <span style={{ fontWeight: 700, fontSize: 13, minWidth: 22, opacity: 0.75 }}>
                        {idx + 1}.
                      </span>
                      <span className="m3-row-title" style={{ flex: 1, minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {displayTitle}
                      </span>
                      <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }} onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          title="Omhoog"
                          disabled={idx === 0}
                          style={{ ...roundBtnStyle, opacity: idx === 0 ? 0.3 : 1 }}
                          onClick={() => onReorderSlides?.(idx, idx - 1)}
                        >
                          <span className="material-symbols-rounded" style={{ fontSize: 18 }}>arrow_upward</span>
                        </button>
                        <button
                          type="button"
                          title="Omlaag"
                          disabled={idx === slides.length - 1}
                          style={{ ...roundBtnStyle, opacity: idx === slides.length - 1 ? 0.3 : 1 }}
                          onClick={() => onReorderSlides?.(idx, idx + 1)}
                        >
                          <span className="material-symbols-rounded" style={{ fontSize: 18 }}>arrow_downward</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </BottomSheet>
      {pixabayOpen && (
        <div
          onClick={() => setPixabayOpen(false)}
          role="dialog"
          aria-modal="true"
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0, 0, 0, 0.56)",
            backdropFilter: "blur(14px)",
            WebkitBackdropFilter: "blur(14px)",
            zIndex: 10001,
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "center",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "min(560px, 94vw)",
              maxHeight: "78vh",
              overflowY: "auto",
              background: slide?.slideBg || "var(--fg, #f4f3ee)",
              color: slide?.slideText || "var(--box-fg, #000000)",
              ...(slide?.slideAccent ? { "--accent": slide.slideAccent } : {}),
              border: "1px solid var(--fg-muted, rgba(0, 0, 0, 0.12))",
              borderBottom: "none",
              borderRadius: "24px 24px 0 0",
              padding: "20px 22px 26px",
              fontFamily: '"Google Sans Flex", "Google Sans", system-ui, sans-serif',
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>Afbeelding zoeken van Pixabay</h2>
              <button
                type="button"
                className="inline-edit-circle-btn"
                title="Sluiten"
                aria-label="Sluiten"
                onClick={() => setPixabayOpen(false)}
              >
                <span className="material-symbols-rounded" aria-hidden="true">close</span>
              </button>
            </div>

            <div className="m3-settings-list">
              <div className="m3-section">
                <span className="m3-section-title">Zoeken</span>
                <div className="m3-group">
                  <div className="m3-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
                    <span className="m3-row-title">Zoekterm</span>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <input
                        type="text"
                        autoFocus
                        style={{ ...sheetInputStyle, flex: 1, minWidth: 0 }}
                        value={pixabayQuery}
                        onChange={(e) => setPixabayQuery(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            runPixabaySearch();
                          }
                        }}
                        placeholder="Bijv. laptop, school, koffie..."
                      />
                      <button
                        type="button"
                        className="weather-test-chip active"
                        onClick={runPixabaySearch}
                        disabled={pixabayBusy}
                        style={{ padding: "6px 14px" }}
                      >
                        {pixabayBusy ? "..." : "Zoek"}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {pixabayResults.length > 0 && (
                <div className="m3-section">
                  <span className="m3-section-title">Resultaten</span>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(3, 1fr)",
                      gap: 10,
                    }}
                  >
                    {pixabayResults.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={async () => {
                          setPixabayBusy(true);
                          try {
                            const saved =
                              (await downloadImageAsDataUrl(item.url)) ||
                              (item.thumbnail && item.thumbnail !== item.url
                                ? await downloadImageAsDataUrl(item.thumbnail)
                                : null);
                            onUpdateSlide({ image: saved || item.url, showImage: true });
                            setPixabayOpen(false);
                          } finally {
                            setPixabayBusy(false);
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
              )}
            </div>

            <div style={{ marginTop: 12, fontSize: 12, opacity: 0.65, textAlign: "center" }}>
              Afbeeldingen via Pixabay
            </div>
          </div>
        </div>
      )}
    </>
  );
}
