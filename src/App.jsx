import { precacheSlideImages } from "./templates/imageCache";
import { useState, useEffect, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import BootSplash from "./BootSplash";
import { SlideBottomSheet } from "./SlideBottomSheet";
import { BottomSheet, ChipGroup, SettingsSection, SettingsRow } from "./ui";
import {
  HomeAssistantApp,
  HaRoomsSidebar,
  loadHaHiddenEntities,
  saveHaHiddenEntities,
} from "./HomeAssistantApp";
import { CustomWebApp } from "./CustomWebApp";
import { WidgetTile, WIDGET_TYPES, WIDGET_SIZES } from "./templates/WidgetsTemplate";
import {
  STORE_APPS,
  STORE_TAB_IDS,
  StoreSidebar,
  StoreContent,
  StoreAppIcon,
  loadInstalledApps,
  saveInstalledApps,
  loadCustomApps,
  saveCustomApps,
  loadStoreWebOverrides,
  saveStoreWebOverrides,
} from "./StoreApp";
import { EditorAuthGate } from "./EditorAuthGate";
import { QrLandingPage } from "./QrLandingPage";
import { DocsPage } from "./DocsPage";
import {
  isEditorHost,
  isInstallHost,
  getAppMode,
  setAppMode,
  getDeviceAuth,
  setDeviceAuth,
  clearDeviceAuth,
  getEditorToken,
  setEditorToken,
  apiFetch,
} from "./cloud";
import {
  SettingsSidebar,
  SettingsContent,
  loadPerfSettings,
  savePerfSettings,
} from "./Settings";
import {
  APP_VERSION,
  isTauriEnv,
  getTauriAppVersion,
  checkForGitHubUpdate,
  getOfflineState,
  checkForOnlineUpdate,
  downloadOfflineBundle,
} from "./offline";
import settingsAppLogo from "./assets/settings-app-logo.svg";
import installersAppLogo from "./assets/installers-app-logo.svg";
import themeAppLogo from "./assets/theme-app-logo.svg";
import weatherAppLogo from "./assets/weather-app-logo.svg";
import storeAppLogo from "./assets/store-app-logo.svg";
import homeAppLogo from "./assets/home-app-logo.svg";
import {
  WATCH_COLOR_PRESETS,
  WATCH_ACCENT_PRESETS,
  WatchColorRow,
} from "./SlideEditor";
import {
  DEFAULT_PRESENTATION,
  parseWWContent,
  SlidePlayer,
  SlideSplitImageBox,
  SlideView,
} from "./Slides";

const IDLE_HIDE_MS = 2500;
const TOP_OPEN_EDGE_PX = 24;
const TOP_KEEP_OPEN_PX = 60;
const LEFT_OPEN_EDGE_PX = 20;
const LEFT_KEEP_OPEN_PX = 84;

const WEATHER_TEST_OPTIONS = [
  { id: "live", label: "Live weer", code: null, isDay: true },
  { id: "clear-day", label: "Zonnig", code: 0, isDay: true },
  { id: "clear-night", label: "Heldere nacht", code: 0, isDay: false },
  { id: "partly", label: "Half bewolkt", code: 2, isDay: true },
  { id: "cloudy", label: "Bewolkt", code: 3, isDay: true },
  { id: "fog", label: "Mist", code: 45, isDay: true },
  { id: "drizzle", label: "Motregen", code: 51, isDay: true },
  { id: "rain", label: "Regen", code: 63, isDay: true },
  { id: "heavyrain", label: "Zware regen", code: 65, isDay: true },
  { id: "thunder", label: "Onweer", code: 95, isDay: true },
  { id: "snow", label: "Sneeuw", code: 73, isDay: true },
  { id: "snow-night", label: "Sneeuw (nacht)", code: 73, isDay: false },
];

function AppSheetClockWidget() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 5000);
    return () => clearInterval(id);
  }, []);

  const hours = String(now.getHours()).padStart(2, "0");
  const minutes = String(now.getMinutes()).padStart(2, "0");

  return (
    <div className="app-sheet-widget-2x2" aria-label="Tijd">
      <div className="app-widget-time">
        {hours}:{minutes}
      </div>
    </div>
  );
}

function App() {
  const savedUi = window.__WACHTWIJS_UI_STATE__ || {};
  const [topToolbarVisible, setTopToolbarVisible] = useState(false);
  const [leftToolbarVisible, setLeftToolbarVisible] = useState(
    () => typeof window !== "undefined" && window.location.hostname.startsWith("editor.")
  );
  const installHost = isInstallHost();
  const parseRouteFromPath = (pathname) => {
    const clean = String(pathname || "/").replace(/\/+$/, "").toLowerCase() || "/";
    if (clean === "/apparaten") return { page: "devices-app" };
    if (clean === "/thema") return { page: "theme-app" };
    if (clean === "/weer") return { page: "weather-app" };
    if (clean === "/home-assistant") return { page: "home-assistant" };
    if (clean.startsWith("/app/")) {
      const id = clean.slice("/app/".length).split("/")[0];
      if (id) return { page: `custom:${decodeURIComponent(id)}` };
    }
    if (clean.startsWith("/web/")) {
      const id = clean.slice("/web/".length).split("/")[0];
      if (id) return { page: `web:${decodeURIComponent(id)}` };
    }
    if (clean === "/store") return { page: "store", storeTab: "smart-home" };
    if (clean.startsWith("/store/")) {
      const tab = clean.slice("/store/".length).split("/")[0];
      const allowed = STORE_TAB_IDS.includes(tab) ? tab : "smart-home";
      return { page: "store", storeTab: allowed };
    }
    if (clean === "/install") return { page: "installers-app" };
    if (clean === "/instellingen") return { page: "settings" };
    if (clean.startsWith("/instellingen/")) {
      const tab = clean.slice("/instellingen/".length).split("/")[0];
      return { page: "settings", settingsTab: tab || "fonts" };
    }
    return { page: null };
  };
  const initialRoute =
    typeof window !== "undefined" ? parseRouteFromPath(window.location.pathname) : { page: null };
  const [activePage, setActivePage] = useState(
    installHost ? "installers-app" : initialRoute.page || savedUi.activePage || "home"
  );
  const [activeSettingsTab, setActiveSettingsTab] = useState(
    initialRoute.settingsTab || savedUi.activeSettingsTab || "fonts"
  );
  const [activeStoreTab, setActiveStoreTab] = useState(
    initialRoute.storeTab || "smart-home"
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.location.protocol !== "http:" && window.location.protocol !== "https:") return;
    if (
      window.location.hostname.startsWith("player.") ||
      window.location.pathname === "/editor" ||
      window.location.pathname.startsWith("/editor/") ||
      window.location.pathname === "/player" ||
      window.location.pathname.startsWith("/player/") ||
      window.location.pathname === "/qr" ||
      window.location.pathname.startsWith("/qr/")
    ) return;
    let targetPath = "/";
    if (activePage === "devices-app") targetPath = "/apparaten";
    else if (activePage === "theme-app") targetPath = "/thema";
    else if (activePage === "weather-app") targetPath = "/weer";
    else if (activePage === "home-assistant") targetPath = "/home-assistant";
    else if (activePage.startsWith("custom:")) {
      targetPath = `/app/${encodeURIComponent(activePage.slice("custom:".length))}`;
    }
    else if (activePage.startsWith("web:")) {
      targetPath = `/web/${encodeURIComponent(activePage.slice("web:".length))}`;
    }
    else if (activePage === "store") {
      targetPath = activeStoreTab ? `/store/${activeStoreTab}` : "/store/smart-home";
    }
    else if (activePage === "installers-app") targetPath = "/install";
    else if (activePage === "settings") {
      targetPath = activeSettingsTab ? `/instellingen/${activeSettingsTab}` : "/instellingen";
    }
    if (window.location.pathname !== targetPath) {
      window.history.replaceState(null, "", targetPath + window.location.search + window.location.hash);
    }
  }, [activePage, activeSettingsTab, activeStoreTab]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onPopState = () => {
      const r = parseRouteFromPath(window.location.pathname);
      if (r.page) setActivePage(r.page);
      else setActivePage("home");
      if (r.settingsTab) setActiveSettingsTab(r.settingsTab);
      if (r.storeTab) setActiveStoreTab(r.storeTab);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const [activeEditorItem, setActiveEditorItem] = useState(
    savedUi.activeEditorItem !== undefined ? savedUi.activeEditorItem : 0
  );
  const [showEditorPreview, setShowEditorPreview] = useState(
    Boolean(savedUi.showEditorPreview)
  );
  const [fontMode, setFontMode] = useState(() => {
    try {
      return localStorage.getItem("wachtwijs_font") || "sans";
    } catch {
      return "sans";
    }
  });

  const [weatherCity, setWeatherCity] = useState(() => {
    try {
      return localStorage.getItem("wachtwijs_weather_city") ?? "Amsterdam";
    } catch {
      return "Amsterdam";
    }
  });

  const [weatherCountry, setWeatherCountry] = useState(() => {
    try {
      return localStorage.getItem("wachtwijs_weather_country") ?? "Nederland";
    } catch {
      return "Nederland";
    }
  });

  const [weatherFahrenheit, setWeatherFahrenheit] = useState(() => {
    try {
      return localStorage.getItem("wachtwijs_weather_fahrenheit") === "true";
    } catch {
      return false;
    }
  });

  const [weatherLightning, setWeatherLightning] = useState(() => {
    try {
      return localStorage.getItem("wachtwijs_weather_lightning") === "true";
    } catch {
      return false;
    }
  });

  function handleToggleWeatherLightning() {
    setWeatherLightning((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("wachtwijs_weather_lightning", String(next));
      } catch { }
      return next;
    });
  }

  const [weatherTest, setWeatherTest] = useState("live");
  const weatherTestOption = WEATHER_TEST_OPTIONS.find(
    (o) => o.id === weatherTest
  );

  window.__WACHTWIJS_WEATHER__ = {
    city: weatherCity,
    country: weatherCountry,
    useFahrenheit: weatherFahrenheit,
    lightning: weatherLightning,
    testCode: weatherTestOption?.code ?? null,
    testIsDay: weatherTestOption?.isDay ?? true,
  };

  const [presentation, setPresentation] = useState(() => {
    try {
      const saved = localStorage.getItem("wachtwijs_presentation");
      if (saved) {
        return parseWWContent(saved, "opgeslagen.ww");
      }
    } catch { }
    return DEFAULT_PRESENTATION;
  });

  const [currentSlideIndex, setCurrentSlideIndex] = useState(
    typeof savedUi.currentSlideIndex === "number" ? savedUi.currentSlideIndex : 0
  );
  const [isPlaying, setIsPlaying] = useState(
    savedUi.isPlaying !== undefined ? savedUi.isPlaying : true
  );

  useEffect(() => {
    window.__WACHTWIJS_UI_STATE__ = {
      activePage,
      activeSettingsTab,
      activeEditorItem,
      showEditorPreview,
      currentSlideIndex,
      isPlaying,
    };
  }, [
    activePage,
    activeSettingsTab,
    activeEditorItem,
    showEditorPreview,
    currentSlideIndex,
    isPlaying,
  ]);
  const [intervalSeconds, setIntervalSeconds] = useState(() => {
    try {
      const saved = Number(localStorage.getItem("wachtwijs_interval"));
      return saved >= 1 ? saved : DEFAULT_PRESENTATION.interval || 20;
    } catch {
      return DEFAULT_PRESENTATION.interval || 20;
    }
  });

  const [disableSlideTimer, setDisableSlideTimer] = useState(true);

  const topIdleTimerRef = useRef(null);
  const topToolbarVisibleRef = useRef(false);
  const inlineEditActiveRef = useRef(false);
  const leftIdleTimerRef = useRef(null);
  const leftToolbarVisibleRef = useRef(false);

  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Lokale app: wijzigingen worden direct automatisch opgeslagen in localStorage.

  const localRevRef = useRef(0);
  const localStorageSaveTimerRef = useRef(null);
  const presentationRef = useRef(presentation);
  presentationRef.current = presentation;

  function savePresentation(nextPres, { markUnsaved = true } = {}) {
    presentationRef.current = nextPres;
    localRevRef.current += 1;
    if (markUnsaved) {
      setHasUnsavedChanges(true);
    }
    setPresentation(nextPres);
    if (localStorageSaveTimerRef.current) clearTimeout(localStorageSaveTimerRef.current);
    localStorageSaveTimerRef.current = setTimeout(() => {
      try {
        localStorage.setItem("wachtwijs_presentation", JSON.stringify(presentationRef.current));
      } catch { }
    }, 500);
  }

  function handleChangeFontMode(mode) {
    setFontMode(mode);
    try {
      localStorage.setItem("wachtwijs_font", mode);
    } catch { }
  }

  function handleChangeWeatherCity(val) {
    setWeatherCity(val);
    try {
      localStorage.setItem("wachtwijs_weather_city", val);
    } catch { }
  }

  function handleChangeWeatherCountry(val) {
    setWeatherCountry(val);
    try {
      localStorage.setItem("wachtwijs_weather_country", val);
    } catch { }
  }

  function handleToggleWeatherFahrenheit() {
    setWeatherFahrenheit((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("wachtwijs_weather_fahrenheit", String(next));
      } catch { }
      return next;
    });
  }

  function buildFullWWSettings() {
    return {
      fontMode,
      intervalSeconds,
      disableSlideTimer: Boolean(disableSlideTimer),
      weatherCity,
      weatherCountry,
      weatherFahrenheit,
      weatherLightning,
      themeColors,
      perfSettings,
    };
  }

  function applyFullWWSettings(s) {
    if (!s || typeof s !== "object") return;
    if (typeof s.fontMode === "string") {
      setFontMode(s.fontMode);
      try { localStorage.setItem("wachtwijs_font", s.fontMode); } catch { }
    }
    if (typeof s.intervalSeconds === "number" && s.intervalSeconds > 0) {
      setIntervalSeconds(s.intervalSeconds);
      try { localStorage.setItem("wachtwijs_interval", String(s.intervalSeconds)); } catch { }
    }
    const nextDisableTimer = Boolean(s.disableSlideTimer);
    setDisableSlideTimer(nextDisableTimer);
    try { localStorage.setItem("wachtwijs_disable_slide_timer", String(nextDisableTimer)); } catch { }
    if (typeof s.weatherCity === "string") {
      setWeatherCity(s.weatherCity);
      try { localStorage.setItem("wachtwijs_weather_city", s.weatherCity); } catch { }
    }
    if (typeof s.weatherCountry === "string") {
      setWeatherCountry(s.weatherCountry);
      try { localStorage.setItem("wachtwijs_weather_country", s.weatherCountry); } catch { }
    }
    if (typeof s.weatherFahrenheit === "boolean") {
      setWeatherFahrenheit(s.weatherFahrenheit);
      try { localStorage.setItem("wachtwijs_weather_fahrenheit", String(s.weatherFahrenheit)); } catch { }
    }
    if (typeof s.weatherLightning === "boolean") {
      setWeatherLightning(s.weatherLightning);
      try { localStorage.setItem("wachtwijs_weather_lightning", String(s.weatherLightning)); } catch { }
    }
    if (s.themeColors && typeof s.themeColors === "object") {
      setThemeColors(s.themeColors);
      try { localStorage.setItem("wachtwijs_theme_colors", JSON.stringify(s.themeColors)); } catch { }
    }
    if (s.perfSettings && typeof s.perfSettings === "object") {
      setPerfSettings((prev) => {
        const next = { ...prev, ...s.perfSettings };
        savePerfSettings(next);
        return next;
      });
    }
  }

  function buildFullWWPayload() {
    return {
      format: "wachtwijs-presentation",
      version: presentation?.version || "2.0",
      title: presentation?.title || "Naamloze presentatie",
      author: presentation?.author || "Onbekend",
      interval: intervalSeconds,
      slides: presentation?.slides || [],
      settings: buildFullWWSettings(),
      presentation,
      themeColors,
    };
  }

  function handleLoadWWFile(rawText, fileName) {
    let rawObj = null;
    try {
      rawObj = JSON.parse(rawText);
    } catch { }
    const contentForParse =
      rawObj?.presentation?.slides && !Array.isArray(rawObj?.slides)
        ? JSON.stringify(rawObj.presentation)
        : rawText;
    const parsed = parseWWContent(contentForParse, fileName);
    savePresentation(parsed);
    setCurrentSlideIndex(0);
    setActiveEditorItem(0);
    if (parsed.interval) {
      setIntervalSeconds(parsed.interval);
      try {
        localStorage.setItem("wachtwijs_interval", String(parsed.interval));
      } catch { }
    }
    if (rawObj?.settings) {
      applyFullWWSettings(rawObj.settings);
    } else if (rawObj?.themeColors) {
      setThemeColors(rawObj.themeColors);
      try { localStorage.setItem("wachtwijs_theme_colors", JSON.stringify(rawObj.themeColors)); } catch { }
    }
  }

  function handleResetPresentation() {
    setPresentation(DEFAULT_PRESENTATION);
    setCurrentSlideIndex(0);
    setActiveEditorItem(0);
    setIntervalSeconds(DEFAULT_PRESENTATION.interval || 8);
    try {
      localStorage.removeItem("wachtwijs_presentation");
      localStorage.setItem(
        "wachtwijs_interval",
        String(DEFAULT_PRESENTATION.interval || 8)
      );
    } catch { }
  }

  function handleNewPresentation() {
    const fresh = {
      format: "wachtwijs-presentation",
      version: "1.0",
      title: "Nieuwe Presentatie",
      author: "WachtWijs",
      interval: intervalSeconds,
      slides: [
        {
          id: `slide-${Date.now()}`,
          template: "title",
          duration: intervalSeconds || 20,
          title: "Nieuwe Presentatie",
          subtitle: "Pas deze dia aan in de WachtWijs editor.",
          body: "",
          bullets: [],
          image: "",
          caption: "",
          imagePosition: "right",
          quote: "",
          author: "",
          columns: [],
        },
      ],
    };
    savePresentation(fresh);
    setCurrentSlideIndex(0);
    setActiveEditorItem(0);
  }

  useEffect(() => {
    precacheSlideImages(presentation?.slides || []);
  }, [presentation?.slides]);

  function handleCreateSlideWithTemplate(templateId) {
    const slides = presentation?.slides || [];
    const newSlide = {
      id: `slide-${Date.now()}`,
      template: templateId,
      duration: intervalSeconds || 20,
      title:
        templateId === "weather-detail" ||
        templateId === "image" ||
        templateId === "slideshow" ||
        templateId === "photo-clock" ||
        templateId === "clock-hub" ||
        templateId === "clock-analog" ||
        templateId === "calendar"
          ? ""
          : templateId === "title"
            ? "<groet>"
            : "Nieuwe dia",
      subtitle: templateId === "title" ? "Welkom bij Renev View" : "",
      titleAlign: "bottom-left",
      body:
        templateId === "text"
          ? "Voeg hier de tekst voor deze dia toe."
          : "",
      bullets: [],
      image: "",
      showImage: false,
      imageFit: templateId === "slideshow" ? "cover" : "contain",
      imageBg: "#000000",
      imageRotation: 0,
      images: [],
      slideshowInterval: 8,
      slideshowTransition: "fade",
      slideshowShuffle: false,
      clockStyle: "graphic",
      caption: "",
      imagePosition: "right",
      location:
        templateId === "weather-detail" || templateId === "clock-hub"
          ? "Amsterdam"
          : "",
      country:
        templateId === "weather-detail" || templateId === "clock-hub"
          ? "Nederland"
          : "",
      useFahrenheit: false,
      watchColor: "",
      watchSecondColor: "",
      watchHandColor: "",
      watchNumColor: "",
      link: "",
    };
    const insertIdx = Math.min(slides.length, Math.max(0, currentSlideIndex + 1));
    const nextSlides = [...slides];
    nextSlides.splice(insertIdx, 0, newSlide);
    savePresentation({
      ...presentation,
      slides: nextSlides,
    });
    setShowEditorPreview(false);
    setCurrentSlideIndex(insertIdx);
    setActiveEditorItem(insertIdx);
  }

  function handleReorderSlides(fromIdx, toIdx) {
    const slides = presentation?.slides || [];

    useEffect(() => {
      precacheSlideImages(slides);
    }, [slides]);
    if (
      fromIdx < 0 ||
      toIdx < 0 ||
      fromIdx >= slides.length ||
      toIdx >= slides.length ||
      fromIdx === toIdx
    ) {
      return;
    }
    const nextSlides = [...slides];
    const [moved] = nextSlides.splice(fromIdx, 1);
    nextSlides.splice(toIdx, 0, moved);
    savePresentation({
      ...presentation,
      slides: nextSlides,
    });
    setActiveEditorItem(toIdx);
  }

  function handleDuplicateActiveSlide() {
    const slides = presentation?.slides || [];

    useEffect(() => {
      precacheSlideImages(slides);
    }, [slides]);
    if (typeof activeEditorItem !== "number" || !slides[activeEditorItem]) return;
    const source = slides[activeEditorItem];
    const copy = {
      ...source,
      id: `slide-${Date.now()}`,
      title: source.title ? `${source.title} (kopie)` : "",
      bullets: Array.isArray(source.bullets) ? [...source.bullets] : [],
      columns: Array.isArray(source.columns)
        ? source.columns.map((c) => ({ ...c }))
        : [],
    };
    const nextSlides = [...slides];
    nextSlides.splice(activeEditorItem + 1, 0, copy);
    savePresentation({
      ...presentation,
      slides: nextSlides,
    });
    setActiveEditorItem(activeEditorItem + 1);
  }

  function handleDeleteActiveSlide() {
    const slides = presentation?.slides || [];

    useEffect(() => {
      precacheSlideImages(slides);
    }, [slides]);
    if (
      typeof activeEditorItem !== "number" ||
      !slides[activeEditorItem] ||
      slides.length <= 1
    ) {
      return;
    }
    const nextSlides = slides.filter((_, idx) => idx !== activeEditorItem);
    savePresentation({
      ...presentation,
      slides: nextSlides,
    });
    setActiveEditorItem(Math.min(activeEditorItem, nextSlides.length - 1));
  }

  function handleExportWW() {
    const exportData = buildFullWWPayload();
    const content = JSON.stringify(exportData, null, 2);
    const blob = new Blob([content], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${(exportData.title || "presentatie")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "presentatie"}.ww`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function handleUpdateActiveSlide(changes) {
    const slides = presentation?.slides || [];

    useEffect(() => {
      precacheSlideImages(slides);
    }, [slides]);
    if (typeof activeEditorItem !== "number" || !slides[activeEditorItem]) return;
    const nextSlides = slides.map((s, idx) =>
      idx === activeEditorItem ? { ...s, ...changes } : s
    );
    savePresentation({
      ...presentation,
      slides: nextSlides,
    });
  }

  function handleChangeActiveSlideDuration(durationSec) {
    const slides = presentation?.slides || [];

    useEffect(() => {
      precacheSlideImages(slides);
    }, [slides]);
    if (typeof activeEditorItem !== "number" || !slides[activeEditorItem]) return;
    const nextSlides = slides.map((s, idx) =>
      idx === activeEditorItem ? { ...s, duration: durationSec } : s
    );
    savePresentation({
      ...presentation,
      slides: nextSlides,
    });
  }

  function handleChangeInterval(seconds) {
    setIntervalSeconds(seconds);
    try {
      localStorage.setItem("wachtwijs_interval", String(seconds));
    } catch { }
  }

  function handlePlaySlideAt(idx) {
    setCurrentSlideIndex(idx);
    setActivePage("home");
  }

  useEffect(() => {
    function showTopToolbarWithTimer() {
      if (inlineEditActiveRef.current) return;
      topToolbarVisibleRef.current = true;
      setTopToolbarVisible(true);
      if (topIdleTimerRef.current) {
        clearTimeout(topIdleTimerRef.current);
      }
      topIdleTimerRef.current = setTimeout(() => {
        topToolbarVisibleRef.current = false;
        setTopToolbarVisible(false);
      }, IDLE_HIDE_MS);
    }

    function hideTopToolbar() {
      topToolbarVisibleRef.current = false;
      setTopToolbarVisible(false);
      if (topIdleTimerRef.current) {
        clearTimeout(topIdleTimerRef.current);
        topIdleTimerRef.current = null;
      }
    }

    function showLeftToolbarWithTimer() {
      leftToolbarVisibleRef.current = true;
      setLeftToolbarVisible(true);
      if (leftIdleTimerRef.current) {
        clearTimeout(leftIdleTimerRef.current);
      }
      leftIdleTimerRef.current = setTimeout(() => {
        leftToolbarVisibleRef.current = false;
        setLeftToolbarVisible(false);
      }, IDLE_HIDE_MS);
    }

    function hideLeftToolbar() {
      leftToolbarVisibleRef.current = false;
      setLeftToolbarVisible(false);
      if (leftIdleTimerRef.current) {
        clearTimeout(leftIdleTimerRef.current);
        leftIdleTimerRef.current = null;
      }
    }

    let lastMouseMoveTs = 0;
    function handleMouseMove(e) {
      if (inlineEditActiveRef.current) {
        if (topToolbarVisibleRef.current) hideTopToolbar();
        return;
      }
      const now = performance.now();
      if (now - lastMouseMoveTs < 100) return;
      lastMouseMoveTs = now;
      const topThreshold = topToolbarVisibleRef.current
        ? TOP_KEEP_OPEN_PX
        : TOP_OPEN_EDGE_PX;
      if (e.clientY <= topThreshold) {
        showTopToolbarWithTimer();
      } else {
        hideTopToolbar();
      }
    }

    function handleMouseLeave(e) {
      if (inlineEditActiveRef.current) {
        if (topToolbarVisibleRef.current) hideTopToolbar();
        return;
      }
      // Als de muis tegen de uiterste bovenrand van het borderless
      // Windows-venster zit, vangt Windows de resize-rand op en vuurt mouseleave.
      if (typeof e.clientY === "number" && e.clientY <= TOP_OPEN_EDGE_PX) {
        showTopToolbarWithTimer();
      } else {
        hideTopToolbar();
      }
    }

    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    document.addEventListener("mouseleave", handleMouseLeave);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseleave", handleMouseLeave);
      if (topIdleTimerRef.current) {
        clearTimeout(topIdleTimerRef.current);
      }
      if (leftIdleTimerRef.current) {
        clearTimeout(leftIdleTimerRef.current);
      }
    };
  }, []);

  async function handleClose() {
    if (!isTauriEnv()) {
      try {
        await fetch("/api/window?action=close");
      } catch { }
      window.close();
      return;
    }
    try {
      await getCurrentWindow().close();
    } catch {
      try {
        await invoke("window_action", { action: "close" });
      } catch {
        window.close();
      }
    }
  }

  async function handleMaximize() {
    if (!isTauriEnv()) {
      try {
        await fetch("/api/window?action=maximize");
      } catch { }
      return;
    }
    try {
      await getCurrentWindow().toggleMaximize();
    } catch {
      try {
        await invoke("window_action", { action: "maximize" });
      } catch { }
    }
  }

  async function handleMinimize() {
    if (!isTauriEnv()) {
      try {
        await fetch("/api/window?action=minimize");
      } catch { }
      return;
    }
    try {
      await getCurrentWindow().minimize();
    } catch {
      try {
        await invoke("window_action", { action: "minimize" });
      } catch { }
    }
  }

  async function handleFullscreen() {
    if (!isTauriEnv()) {
      try {
        await fetch("/api/window?action=fullscreen");
      } catch { }
      try {
        if (!document.fullscreenElement) {
          await document.documentElement.requestFullscreen();
        } else {
          await document.exitFullscreen();
        }
      } catch { }
      return;
    }
    try {
      await invoke("window_action", { action: "fullscreen" });
    } catch {
      try {
        const win = getCurrentWindow();
        const isFs = await win.isFullscreen();
        await win.setFullscreen(!isFs);
      } catch { }
    }
  }

  function handleSettings() {
    setActivePage((prev) => (prev === "settings" ? "home" : "settings"));
  }

  const [inlineEditMode, setInlineEditMode] = useState(false);
  const [haSettingsOpen, setHaSettingsOpen] = useState(false);
  const [haReloadNonce, setHaReloadNonce] = useState(0);
  const [haConnected, setHaConnected] = useState(false);
  const [haViewMode, setHaViewMode] = useState(() => {
    try {
      return localStorage.getItem("wachtwijs_ha_view_mode") === "native" ? "native" : "web";
    } catch {
      return "web";
    }
  });
  function handleChangeHaViewMode(mode) {
    setHaViewMode(mode);
    try {
      localStorage.setItem("wachtwijs_ha_view_mode", mode);
    } catch {}
  }

  const [haSelectedRoomId, setHaSelectedRoomId] = useState("all");
  const [haHiddenEntities, setHaHiddenEntities] = useState(() => loadHaHiddenEntities());
  const [haRoomsMeta, setHaRoomsMeta] = useState({
    rooms: [],
    totalVisibleCount: 0,
    hiddenCount: 0,
  });

  function handleHideHaEntity(entityId) {
    setHaHiddenEntities((prev) => {
      if (prev.includes(entityId)) return prev;
      const next = [...prev, entityId];
      saveHaHiddenEntities(next);
      return next;
    });
  }

  function handleUnhideHaEntity(entityId) {
    setHaHiddenEntities((prev) => {
      const next = prev.filter((id) => id !== entityId);
      saveHaHiddenEntities(next);
      return next;
    });
  }

  const [idleReturnSeconds, setIdleReturnSeconds] = useState(() => {
    try {
      const v = Number(localStorage.getItem("wachtwijs_idle_return_sec"));
      return v > 0 ? v : 0;
    } catch {
      return 0;
    }
  });

  function handleChangeIdleReturnSeconds(sec) {
    const val = Math.max(0, Number(sec) || 0);
    setIdleReturnSeconds(val);
    try {
      localStorage.setItem("wachtwijs_idle_return_sec", String(val));
    } catch {}
  }
  const [installedApps, setInstalledApps] = useState(() => loadInstalledApps());
  const [customApps, setCustomApps] = useState(() => loadCustomApps());
  const [storeWebOverrides, setStoreWebOverrides] = useState(() => loadStoreWebOverrides());
  const [webSettingsOpen, setWebSettingsOpen] = useState(false);
  const [webReloadNonce, setWebReloadNonce] = useState(0);

  function handleInstallApp(appId) {
    setInstalledApps((prev) => {
      if (prev.includes(appId)) return prev;
      const next = [...prev, appId];
      saveInstalledApps(next);
      return next;
    });
  }

  function handleUninstallApp(appId) {
    setInstalledApps((prev) => {
      const next = prev.filter((id) => id !== appId);
      saveInstalledApps(next);
      return next;
    });
    if (
      (appId === "home-assistant" && activePage === "home-assistant") ||
      activePage === `web:${appId}`
    ) {
      if (activePage === `web:${appId}` && isTauriEnv()) {
        invoke("web_webview_reset").catch(() => {});
      }
      setActivePage("store");
    }
  }

  function handleUpdateStoreWebOverride(appId, patch) {
    setStoreWebOverrides((prev) => {
      const next = {
        ...prev,
        [appId]: { ...(prev[appId] || {}), ...patch },
      };
      saveStoreWebOverrides(next);
      return next;
    });
  }

  function handleAddCustomApp(appData) {
    const id = `web-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const nextApp = { id, ...appData };
    setCustomApps((prev) => {
      const next = [...prev, nextApp];
      saveCustomApps(next);
      return next;
    });
  }

  function handleUpdateCustomApp(id, patch) {
    setCustomApps((prev) => {
      const next = prev.map((a) => (a.id === id ? { ...a, ...patch } : a));
      saveCustomApps(next);
      return next;
    });
  }

  function handleDeleteCustomApp(id) {
    setCustomApps((prev) => {
      const next = prev.filter((a) => a.id !== id);
      saveCustomApps(next);
      return next;
    });
    if (activePage === `custom:${id}`) {
      if (isTauriEnv()) {
        invoke("web_webview_reset").catch(() => {});
      }
      setActivePage("store");
    }
  }

  const activeCustomApp = activePage.startsWith("custom:")
    ? customApps.find((a) => `custom:${a.id}` === activePage) || null
    : null;
  const activeStoreWebApp = (() => {
    if (!activePage.startsWith("web:")) return null;
    const id = activePage.slice("web:".length);
    if (!installedApps.includes(id)) return null;
    const base = STORE_APPS.find((a) => a.id === id && a.kind === "web");
    if (!base) return null;
    const ov = storeWebOverrides[id];
    return ov ? { ...base, ...ov } : base;
  })();
  const activeWebApp = activeCustomApp || activeStoreWebApp;
  const activeWebIsCatalog = Boolean(activeStoreWebApp);

  useEffect(() => {
    if (!activeWebApp && isTauriEnv()) {
      invoke("web_webview_set_visible", { visible: false }).catch(() => {});
    }
  }, [activeWebApp]);
  inlineEditActiveRef.current = activePage === "home" && inlineEditMode;

  useEffect(() => {
    if (!(activePage === "home" && inlineEditMode)) return;
    topToolbarVisibleRef.current = false;
    setTopToolbarVisible(false);
    if (topIdleTimerRef.current) {
      clearTimeout(topIdleTimerRef.current);
      topIdleTimerRef.current = null;
    }
  }, [activePage, inlineEditMode]);

  useEffect(() => {
    if (activePage !== "home") return;
    function onKey(e) {
      const tag = e.target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || e.target?.isContentEditable) return;
      const allSlides = presentation?.slides || [];
      const total =
        !inlineEditMode && allSlides.some((s) => !s.hidden)
          ? allSlides.filter((s) => !s.hidden).length
          : allSlides.length;
      if (total <= 1) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        setCurrentSlideIndex((prev) => (prev + 1) % total);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setCurrentSlideIndex((prev) => (prev - 1 + total) % total);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [inlineEditMode, activePage, presentation?.slides]);

  function handleWeatherApp() {
    setActivePage((prev) => (prev === "weather-app" ? "home" : "weather-app"));
  }

  const [activeInstallersOs, setActiveInstallersOs] = useState("windows");

  function handleInstallersApp() {
    if (installHost) return;
    setActivePage((prev) =>
      prev === "installers-app" ? "home" : "installers-app"
    );
  }

  const [themeColors, setThemeColors] = useState(() => {
    try {
      const raw = localStorage.getItem("wachtwijs_theme_colors");
      return raw ? JSON.parse(raw) : { bg: "", text: "", accent: "" };
    } catch {
      return { bg: "", text: "", accent: "" };
    }
  });

  function updateThemeColors(patch) {
    setThemeColors((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem("wachtwijs_theme_colors", JSON.stringify(next));
      } catch { }
      return next;
    });
  }

  function handleThemeApp() {
    setActivePage((prev) => (prev === "theme-app" ? "home" : "theme-app"));
  }

  const THEME_PRESETS = [
    { id: "standaard-licht", name: "Standaard Licht", bg: "#f4f3ee", text: "#181816", accent: "#2563eb" },
    { id: "donker-leisteen", name: "Donker Leisteen", bg: "#111318", text: "#f1f3f5", accent: "#60a5fa" },
    { id: "middernacht-blauw", name: "Middernacht Blauw", bg: "#0b192c", text: "#e2e8f0", accent: "#38bdf8" },
    { id: "warm-zand", name: "Warm Zand", bg: "#f6efe6", text: "#2c221b", accent: "#c25e2e" },
    { id: "bosgroen", name: "Bosgroen", bg: "#0f241c", text: "#e6f2ec", accent: "#34d399" },
    { id: "zacht-salie", name: "Zacht Salie", bg: "#edf3ee", text: "#1b2e22", accent: "#2e7d52" },
    { id: "koninklijk-paars", name: "Koninklijk Paars", bg: "#1a132b", text: "#f3eefe", accent: "#a78bfa" },
    { id: "zonsondergang", name: "Zonsondergang", bg: "#261419", text: "#fdf2f4", accent: "#fb7185" },
    { id: "klinisch-wit", name: "Klinisch Wit", bg: "#ffffff", text: "#0f172a", accent: "#0284c7" },
    { id: "goud-antraciet", name: "Goud & Antraciet", bg: "#18181b", text: "#fafaf9", accent: "#eab308" },
  ];

  const screenThemeStyle = {
    ...(themeColors.bg ? { "--fg": themeColors.bg } : {}),
    ...(themeColors.text ? { "--box-fg": themeColors.text } : {}),
    ...(themeColors.accent
      ? { "--accent": themeColors.accent, "--md-sys-color-primary": themeColors.accent }
      : {}),
  };

  async function handleScreenMouseDown(e) {
    if (e.button !== 0 || e.detail > 1) return;
    if (e.clientY >= window.innerHeight - 80) return;
    if (
      e.target.closest(
        ".content-box, .slide-image-box, .right-sidebar-box, .right-sidebar-qr-box, .editor-url-box, .toolbar, .settings-sidebar, .editor-sidebar, .editor-right-toolbar, .slide-progress-box, .bottom-dock-row, .slide-nav-dock, .bottom-dock-app-btn, .home-edit-card-actions, .ww-sheet-backdrop, .ww-sheet-panel, button, input, textarea, a"
      )
    )
      return;
    try {
      await getCurrentWindow().startDragging();
    } catch {
      try {
        await invoke("window_action", { action: "drag" });
      } catch { }
    }
  }

  const [needsWebInstall, setNeedsWebInstall] = useState(false);
  const [installBusy, setInstallBusy] = useState(false);
  const [installLoaderExiting, setInstallLoaderExiting] = useState(false);
  const [perfSettings, setPerfSettings] = useState(() => loadPerfSettings());

  function handleChangePerfSettings(patch) {
    setPerfSettings((prev) => {
      const next = { ...prev, ...patch };
      savePerfSettings(next);
      return next;
    });
  }

  const [showBootSplash, setShowBootSplash] = useState(
    () => !isInstallHost() && !isTauriEnv() && Boolean(getOfflineState().buildId) && !perfSettings.skipBootAnimation
  );
  const [bootSplashExiting, setBootSplashExiting] = useState(false);

  useEffect(() => {
    if (isTauriEnv() || needsWebInstall || !showBootSplash) return;
    const exitTimer = setTimeout(() => setBootSplashExiting(true), 4380);
    const doneTimer = setTimeout(() => {
      setShowBootSplash(false);
      setBootSplashExiting(false);
    }, 5000);
    return () => {
      clearTimeout(exitTimer);
      clearTimeout(doneTimer);
    };
  }, [needsWebInstall, showBootSplash]);
  const [installStatus, setInstallStatus] = useState("");
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === "undefined" ? true : navigator.onLine !== false
  );
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [appVersion, setAppVersion] = useState(APP_VERSION);
  const [githubUpdateInfo, setGithubUpdateInfo] = useState(null);
  const [autoUpdating, setAutoUpdating] = useState(false);
  const [autoUpdateStatus, setAutoUpdateStatus] = useState("");
  const [autoUpdateFading, setAutoUpdateFading] = useState(false);

  useEffect(() => {
    if (!isTauriEnv()) return;
    let cancelled = false;
    getTauriAppVersion().then((v) => {
      if (!cancelled && v) setAppVersion(v);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  const [configuredEditorDomain, setConfiguredEditorDomain] = useState("");
  const [configuredPlayerDomain, setConfiguredPlayerDomain] = useState("");
  const [configuredQrDomain, setConfiguredQrDomain] = useState("");
  const editorHost = true;
  const [directPlayerToken] = useState(
    () =>
      (typeof window !== "undefined"
        ? window.location.pathname.match(/^\/(?:player\/)?([a-fA-F0-9]{6,128})$/)?.[1]
        : null) || null
  );
  const isPlayerHost =
    typeof window !== "undefined" && window.location.hostname.startsWith("player.");
  const [betaUi, setBetaUi] = useState(() => {
    try {
      return localStorage.getItem("wachtwijs_beta_ui") !== "0";
    } catch {
      return true;
    }
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.betaUI = (enable) => {
      setBetaUi((prev) => {
        const next = typeof enable === "boolean" ? enable : !prev;
        try {
          localStorage.setItem("wachtwijs_beta_ui", next ? "1" : "0");
        } catch { }
        console.info(`WachtWijs Beta UI: ${next ? "AAN" : "UIT"}`);
        return next;
      });
    };
    return () => {
      try {
        delete window.betaUI;
      } catch { }
    };
  }, []);

  const [betaScale, setBetaScale] = useState(0.55);

  useEffect(() => {
    if (!betaUi || activePage !== "home" || !inlineEditMode) return;
    const updateScale = () => {
      const availW = Math.max(320, window.innerWidth - 150);
      const availH = Math.max(200, window.innerHeight - 180);
      const next = Math.min(1, Math.max(0.2, Math.min(availW / 1920, availH / 1080)));
      setBetaScale(next);
    };
    updateScale();
    window.addEventListener("resize", updateScale);
    return () => window.removeEventListener("resize", updateScale);
  }, [betaUi, activePage, inlineEditMode]);

  const [appMode, setAppModeState] = useState("full");
  const [deviceAuth, setDeviceAuthState] = useState(() =>
    directPlayerToken
      ? { deviceToken: directPlayerToken, paired: true, directLink: true }
      : getDeviceAuth()
  );
  const [copiedPlayerLink, setCopiedPlayerLink] = useState(false);
  const [cloudUpdatedAt, setCloudUpdatedAt] = useState(0);
  const cloudUpdatedAtRef = useRef(0);
  const publishRef = useRef(null);
  const [editorToken, setEditorTokenState] = useState(() => getEditorToken());
  const [editorUser, setEditorUser] = useState({ id: "local", email: "lokaal@wachtwijs.nl" });
  const [needsSetup, setNeedsSetup] = useState(false);
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authPasswordConfirm, setAuthPasswordConfirm] = useState("");
  const [authError, setAuthError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [setupEditorDomain, setSetupEditorDomain] = useState("");
  const [setupPlayerDomain, setSetupPlayerDomain] = useState("");
  const [githubOwner, setGithubOwner] = useState("");
  const [githubRepo, setGithubRepo] = useState("");
  const [githubToken, setGithubToken] = useState("");
  const [updateInfo, setUpdateInfo] = useState(null);
  const [updateBusy, setUpdateBusy] = useState(false);
  const playerVersionRef = useRef("");
  const [editorDevices, setEditorDevices] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState("");
  const [pairCodeInput, setPairCodeInput] = useState("");
  const [pairNameInput, setPairNameInput] = useState("");
  const [cloudStatus, setCloudStatus] = useState("");
  const [bottomSheetMode, setBottomSheetMode] = useState(null);
  const [appMenuOpen, setAppMenuOpen] = useState(false);
  const [appSheetPulling, setAppSheetPulling] = useState(false);
  const appSheetControllerRef = useRef(null);
  const [appDrawerEditMode, setAppDrawerEditMode] = useState(false);
  const [appDrawerSubView, setAppDrawerSubView] = useState(null); // null | "gallery" | { type: "config", widgetId: string }
  const [galleryWidgetSize, setGalleryWidgetSize] = useState("2x2");
  const [haEntitiesList, setHaEntitiesList] = useState([]);
  const appGridRef = useRef(null);
  const [appDragKey, setAppDragKey] = useState(null);
  const [appDragOffset, setAppDragOffset] = useState({ x: 0, y: 0 });
  const [appDropTarget, setAppDropTarget] = useState(null);
  const appDragSuppressClickRef = useRef(false);
  const [appMenuOrder, setAppMenuOrder] = useState(() => {
    try {
      const raw = localStorage.getItem("wachtwijs_app_menu_order");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });
  const [appGridLayout, setAppGridLayout] = useState(() => {
    try {
      const raw = localStorage.getItem("renev_view_app_grid_layout");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return {};
  });

  function canPlaceInGrid(occupied, col, row, w, h) {
    if (col < 0 || row < 0 || col + w > 4) return false;
    for (let r = row; r < row + h; r++) {
      for (let c = col; c < col + w; c++) {
        if (occupied.has(`${c},${r}`)) return false;
      }
    }
    return true;
  }

  function markGridOccupied(occupied, col, row, w, h) {
    for (let r = row; r < row + h; r++) {
      for (let c = col; c < col + w; c++) {
        occupied.add(`${c},${r}`);
      }
    }
  }

  function findFirstFreeGridSlot(occupied, w, h) {
    for (let row = 0; row < 60; row++) {
      for (let col = 0; col <= 4 - w; col++) {
        if (canPlaceInGrid(occupied, col, row, w, h)) {
          return { col, row };
        }
      }
    }
    return { col: 0, row: 0 };
  }

  function computeAppGridLayout(entries, savedLayout) {
    const occupied = new Set();
    const placed = [];
    const withPos = [];
    const withoutPos = [];

    for (const entry of entries) {
      const pos = savedLayout?.[entry.key];
      if (
        pos &&
        Number.isInteger(pos.col) &&
        Number.isInteger(pos.row) &&
        pos.col >= 0 &&
        pos.row >= 0 &&
        pos.col + entry.w <= 4
      ) {
        withPos.push({ entry, col: pos.col, row: pos.row });
      } else {
        withoutPos.push(entry);
      }
    }

    withPos.sort((a, b) => a.row - b.row || a.col - b.col);

    for (const item of withPos) {
      const { entry, col, row } = item;
      const slot = canPlaceInGrid(occupied, col, row, entry.w, entry.h)
        ? { col, row }
        : findFirstFreeGridSlot(occupied, entry.w, entry.h);
      markGridOccupied(occupied, slot.col, slot.row, entry.w, entry.h);
      placed.push({ ...entry, ...slot });
    }

    const orderMap = new Map(appMenuOrder.map((k, i) => [k, i]));
    withoutPos.sort((a, b) => {
      const ai = orderMap.has(a.key) ? orderMap.get(a.key) : 9999;
      const bi = orderMap.has(b.key) ? orderMap.get(b.key) : 9999;
      return ai - bi;
    });

    for (const entry of withoutPos) {
      const slot = findFirstFreeGridSlot(occupied, entry.w, entry.h);
      markGridOccupied(occupied, slot.col, slot.row, entry.w, entry.h);
      placed.push({ ...entry, ...slot });
    }

    const maxRow = placed.reduce((acc, p) => Math.max(acc, p.row + p.h), 0);
    return { placed, occupied, maxRow };
  }

  function commitAppGridDrop(placedItems, dragKey, targetCol, targetRow) {
    const dragged = placedItems.find((p) => p.key === dragKey);
    if (!dragged) return;
    const clampedCol = Math.max(0, Math.min(4 - dragged.w, targetCol));
    const clampedRow = Math.max(0, targetRow);
    const others = placedItems.filter((p) => p.key !== dragKey);

    const overlaps = (aCol, aRow, aW, aH, bCol, bRow, bW, bH) =>
      aCol < bCol + bW && aCol + aW > bCol && aRow < bRow + bH && aRow + aH > bRow;

    const overlapping = others.filter((o) =>
      overlaps(clampedCol, clampedRow, dragged.w, dragged.h, o.col, o.row, o.w, o.h)
    );

    const nextLayout = {};
    const occupied = new Set();

    nextLayout[dragged.key] = { col: clampedCol, row: clampedRow };
    markGridOccupied(occupied, clampedCol, clampedRow, dragged.w, dragged.h);

    if (
      dragged.w === 1 &&
      dragged.h === 1 &&
      overlapping.length === 1 &&
      overlapping[0].w === 1 &&
      overlapping[0].h === 1
    ) {
      const targetItem = overlapping[0];
      nextLayout[targetItem.key] = { col: dragged.col, row: dragged.row };
      markGridOccupied(occupied, dragged.col, dragged.row, targetItem.w, targetItem.h);
      for (const o of others) {
        if (o.key === targetItem.key) continue;
        nextLayout[o.key] = { col: o.col, row: o.row };
        markGridOccupied(occupied, o.col, o.row, o.w, o.h);
      }
    } else {
      const overlappingKeys = new Set(overlapping.map((o) => o.key));
      for (const o of others) {
        if (overlappingKeys.has(o.key)) continue;
        if (canPlaceInGrid(occupied, o.col, o.row, o.w, o.h)) {
          nextLayout[o.key] = { col: o.col, row: o.row };
          markGridOccupied(occupied, o.col, o.row, o.w, o.h);
        } else {
          overlappingKeys.add(o.key);
        }
      }
      for (const o of others) {
        if (!overlappingKeys.has(o.key)) continue;
        const slot = findFirstFreeGridSlot(occupied, o.w, o.h);
        nextLayout[o.key] = slot;
        markGridOccupied(occupied, slot.col, slot.row, o.w, o.h);
      }
    }

    setAppGridLayout(nextLayout);
    try {
      localStorage.setItem("renev_view_app_grid_layout", JSON.stringify(nextLayout));
    } catch {}
  }

  function startAppGridPointerDrag(e, draggedItem, placedItems) {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    if (e.target.closest("input, textarea, select, .app-sheet-remove-badge")) return;
    const startX = e.clientX;
    const startY = e.clientY;
    const pointerId = e.pointerId;
    let moved = false;
    let latestTarget = { col: draggedItem.col, row: draggedItem.row };

    let longPressTimer = !appDrawerEditMode
      ? setTimeout(() => {
          longPressTimer = null;
          if (!moved) {
            appDragSuppressClickRef.current = true;
            setAppDrawerEditMode(true);
          }
        }, 420)
      : null;

    const clearLongPress = () => {
      if (longPressTimer) {
        clearTimeout(longPressTimer);
        longPressTimer = null;
      }
    };

    const computeTarget = (clientX, clientY) => {
      const gridEl = appGridRef.current;
      if (!gridEl) return latestTarget;
      const rect = gridEl.getBoundingClientRect();
      const gap = 14;
      const cellW = (rect.width - gap * 3) / 4;
      if (cellW <= 0) return latestTarget;
      const step = cellW + gap;
      const itemCenterOffsetX = ((draggedItem.w - 1) * step) / 2;
      const itemCenterOffsetY = ((draggedItem.h - 1) * step) / 2;
      const relX = clientX - rect.left - itemCenterOffsetX;
      const relY = clientY - rect.top - itemCenterOffsetY;
      const col = Math.max(0, Math.min(4 - draggedItem.w, Math.floor(relX / step)));
      const row = Math.max(0, Math.min(20, Math.floor(relY / step)));
      return { col, row };
    };

    const onMove = (ev) => {
      if (ev.pointerId !== pointerId) return;
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!moved) {
        if (Math.hypot(dx, dy) < 8) return;
        clearLongPress();
        moved = true;
        appDragSuppressClickRef.current = true;
        setAppDragKey(draggedItem.key);
      }
      setAppDragOffset({ x: dx, y: dy });
      const target = computeTarget(ev.clientX, ev.clientY);
      latestTarget = target;
      setAppDropTarget(target);
    };

    const onEnd = (ev) => {
      if (ev.type !== "blur" && ev.pointerId !== pointerId) return;
      clearLongPress();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onEnd);
      window.removeEventListener("pointercancel", onEnd);
      window.removeEventListener("blur", onEnd);
      setAppDragKey(null);
      setAppDragOffset({ x: 0, y: 0 });
      setAppDropTarget(null);
      if (moved) {
        commitAppGridDrop(placedItems, draggedItem.key, latestTarget.col, latestTarget.row);
      }
      setTimeout(() => {
        appDragSuppressClickRef.current = false;
      }, 40);
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onEnd, { passive: true });
    window.addEventListener("pointercancel", onEnd, { passive: true });
    window.addEventListener("blur", onEnd);
  }
  const [appMenuWidgets, setAppMenuWidgets] = useState(() => {
    try {
      const raw = localStorage.getItem("wachtwijs_app_menu_widgets");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [{ id: "app-w-clock", type: "clock", size: "2x2" }];
  });

  function saveAppMenuWidgets(next) {
    setAppMenuWidgets(next);
    try {
      localStorage.setItem("wachtwijs_app_menu_widgets", JSON.stringify(next));
    } catch {}
  }

  useEffect(() => {
    if (!appMenuOpen) {
      setAppDrawerEditMode(false);
      setAppDrawerSubView(null);
    }
  }, [appMenuOpen]);

  useEffect(() => {
    if (!appDrawerSubView || !isTauriEnv()) return;
    let cancelled = false;
    async function loadHaEntities() {
      try {
        const raw = localStorage.getItem("wachtwijs_ha_config");
        if (!raw) return;
        const cfg = JSON.parse(raw);
        if (!cfg?.url || !cfg?.token) return;
        const res = await invoke("ha_fetch_rooms", { url: cfg.url, token: cfg.token });
        if (cancelled) return;
        const allowed = new Set(["light", "switch", "fan", "input_boolean", "scene", "script", "climate"]);
        const list = (res?.states || [])
          .filter((s) => s?.entity_id && allowed.has(s.entity_id.split(".")[0]))
          .sort((a, b) =>
            (a.attributes?.friendly_name || a.entity_id).localeCompare(
              b.attributes?.friendly_name || b.entity_id,
              "nl"
            )
          );
        setHaEntitiesList(list);
      } catch {}
    }
    loadHaEntities();
    return () => {
      cancelled = true;
    };
  }, [appDrawerSubView]);

  useEffect(() => {
    if (!idleReturnSeconds || idleReturnSeconds <= 0) return;
    if (activePage !== "home" || inlineEditMode || appMenuOpen || bottomSheetMode) return;
    if (currentSlideIndex === 0) return;

    let timer = null;
    const resetTimer = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        setCurrentSlideIndex(0);
      }, idleReturnSeconds * 1000);
    };

    resetTimer();
    const events = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    return () => {
      if (timer) clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [idleReturnSeconds, activePage, inlineEditMode, appMenuOpen, bottomSheetMode, currentSlideIndex]);

  useEffect(() => {
    if (!appMenuOpen) return;
    function onKeyDown(e) {
      if (e.key === "Escape") {
        if (appDrawerSubView) {
          setAppDrawerSubView(null);
        } else if (appDrawerEditMode) {
          setAppDrawerEditMode(false);
        } else {
          setAppMenuOpen(false);
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [appMenuOpen, appDrawerEditMode, appDrawerSubView]);

  useEffect(() => {
    if (!inlineEditMode || bottomSheetMode) return;
    function onKeyDown(e) {
      if (e.key === "Escape") {
        setInlineEditMode(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [inlineEditMode, bottomSheetMode]);

  useEffect(() => {
    if (appMenuOpen || inlineEditMode || bottomSheetMode || installHost) return;
    let st = null;
    let suppressClick = false;
    function onPointerDown(e) {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      if (e.target.closest?.("button, a, input, textarea, select, [contenteditable='true']")) return;
      if (e.clientY <= 40) return;
      const onHome = activePage === "home";
      const inBottomZone =
        e.clientY >= window.innerHeight - 80 ||
        Boolean(e.target.closest?.(".bottom-dock-row"));
      if (!onHome && !inBottomZone) return;
      suppressClick = false;
      st = {
        id: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        active: false,
        cancelled: false,
        samples: [{ y: e.clientY, t: performance.now() }],
      };
    }
    function onPointerMove(e) {
      if (!st || st.id !== e.pointerId || st.cancelled) return;
      const dx = e.clientX - st.startX;
      const dy = e.clientY - st.startY;
      if (!st.active) {
        if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.1) {
          st.cancelled = true;
          return;
        }
        if (dy < -8 && Math.abs(dy) > Math.abs(dx) * 1.15) {
          st.active = true;
          suppressClick = true;
          setAppSheetPulling(true);
          appSheetControllerRef.current?.beginPullUp?.();
        } else {
          return;
        }
      }
      const now = performance.now();
      st.samples.push({ y: e.clientY, t: now });
      while (st.samples.length > 2 && now - st.samples[0].t > 100) {
        st.samples.shift();
      }
      appSheetControllerRef.current?.updatePullUp?.(-dy);
    }
    function onPointerEnd(e) {
      if (!st || st.id !== e.pointerId) return;
      const cur = st;
      st = null;
      if (!cur.active) return;
      let vy = 0;
      if (cur.samples.length >= 2) {
        const first = cur.samples[0];
        const last = cur.samples[cur.samples.length - 1];
        const dt = Math.max(0.016, (last.t - first.t) / 1000);
        vy = (last.y - first.y) / dt;
      }
      setAppSheetPulling(false);
      appSheetControllerRef.current?.endPullUp?.(vy);
    }
    function onClickCapture(e) {
      if (suppressClick) {
        suppressClick = false;
        e.preventDefault();
        e.stopPropagation();
      }
    }
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", onPointerEnd, { passive: true });
    window.addEventListener("pointercancel", onPointerEnd, { passive: true });
    window.addEventListener("click", onClickCapture, true);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerEnd);
      window.removeEventListener("pointercancel", onPointerEnd);
      window.removeEventListener("click", onClickCapture, true);
    };
  }, [activePage, appMenuOpen, inlineEditMode, bottomSheetMode, installHost]);
  const wwImportInputRef = useRef(null);
  const [activeDeviceTab, setActiveDeviceTab] = useState("share");
  const [editorScreenReady, setEditorScreenReady] = useState(false);
  const [editorPairingNew, setEditorPairingNew] = useState(false);
  const authCodeRefs = useRef([]);
  const pairCodeRefs = useRef([]);
  const [autoPlayerSec, setAutoPlayerSec] = useState(30);

  useEffect(() => {
    if (editorHost || !needsWebInstall || installBusy || isPhoneDevice()) return;
    if (autoPlayerSec <= 0) {
      handleWebInstall("player");
      return;
    }
    const id = setTimeout(() => setAutoPlayerSec((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [editorHost, needsWebInstall, installBusy, autoPlayerSec]);

  // Player: sync presentatie elke 15s (1 Editor, 1 Player)
  useEffect(() => {
    if (editorHost) return;
    let cancelled = false;
    async function syncPresentation() {
      try {
        const syncRes = await apiFetch(`/api/presentation?since=${cloudUpdatedAtRef.current}`);
        if (!cancelled && syncRes.changed && syncRes.ww) {
          if (syncRes.ww.presentation) {
            savePresentation(syncRes.ww.presentation, { markUnsaved: false });
          } else if (Array.isArray(syncRes.ww.slides)) {
            savePresentation(parseWWContent(JSON.stringify(syncRes.ww), "cloud.ww"), { markUnsaved: false });
          }
          if (syncRes.ww.settings) {
            applyFullWWSettings(syncRes.ww.settings);
          } else if (syncRes.ww.themeColors) {
            setThemeColors(syncRes.ww.themeColors);
            try { localStorage.setItem("wachtwijs_theme_colors", JSON.stringify(syncRes.ww.themeColors)); } catch { }
          }
          const nextUpdatedAt = syncRes.updatedAt || Date.now();
          cloudUpdatedAtRef.current = nextUpdatedAt;
          setCloudUpdatedAt(nextUpdatedAt);
          const incomingReloadAt = Number(syncRes.ww?.presentation?.forceReloadAt || 0);
          const lastReloadAt = Number(localStorage.getItem("wachtwijs_last_reload_at") || 0);
          if (incomingReloadAt > lastReloadAt) {
            try { localStorage.setItem("wachtwijs_last_reload_at", String(incomingReloadAt)); } catch { }
            try {
              if ("caches" in window) {
                const keys = await window.caches.keys();
                await Promise.all(keys.map((k) => window.caches.delete(k)));
              }
            } catch { }
            const u = new URL(window.location.href);
            u.searchParams.set("_r", String(incomingReloadAt));
            window.location.replace(u.toString());
            return;
          }
        }
      } catch {
        // blijf offline doorspelen vanuit lokale cache
      }
    }
    syncPresentation();
    const id = setInterval(syncPresentation, 15000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [editorHost]);

  // Haal geconfigureerde domeinen op via /api/version
  useEffect(() => {
    let cancelled = false;
    apiFetch("/api/version")
      .then((res) => {
        if (cancelled) return;
        if (res?.editorDomain) setConfiguredEditorDomain(String(res.editorDomain).toLowerCase());
        if (res?.playerDomain) setConfiguredPlayerDomain(String(res.playerDomain).toLowerCase());
        if (res?.qrDomain) setConfiguredQrDomain(String(res.qrDomain).toLowerCase());
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Player: check elke uur /api/version en herlaad bij nieuwe versie
  useEffect(() => {
    if (editorHost) return;
    let cancelled = false;
    async function checkVersion() {
      try {
        const res = await apiFetch("/api/version");
        const v = String(res?.version || "");
        if (!v || cancelled) return;
        if (!playerVersionRef.current) {
          playerVersionRef.current = v;
        } else if (playerVersionRef.current !== v) {
          window.location.reload();
        }
      } catch { }
    }
    checkVersion();
    const id = setInterval(checkVersion, 60 * 60 * 1000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [editorHost]);

  useEffect(() => {
    if (!editorHost || !editorScreenReady) return;
    function onKeyDown(e) {
      if ((e.ctrlKey || e.metaKey) && (e.key === "s" || e.key === "S")) {
        e.preventDefault();
        void publishRef.current?.();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editorHost, editorScreenReady]);
  // Editor: lokaal direct gereed zonder cloud-auth
  useEffect(() => {
    setEditorScreenReady(true);
  }, []);

  useEffect(() => {
    function onOnline() {
      setIsOnline(true);
    }
    function onOffline() {
      setIsOnline(false);
    }
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  useEffect(() => {
    if (!isOnline || !isTauriEnv()) return;
    let cancelled = false;
    async function check() {
      const res = await checkForGitHubUpdate();
      if (!cancelled && res.ok) {
        setGithubUpdateInfo(res);
        setUpdateAvailable(Boolean(res.available));
      }
    }
    const startTimer = setTimeout(check, 3000);
    const id = setInterval(check, 30 * 60 * 1000);
    return () => {
      cancelled = true;
      clearTimeout(startTimer);
      clearInterval(id);
    };
  }, [isOnline]);

  async function handleWebInstall(chosenMode = "full") {
    if (installBusy) return;
    setAppMode(chosenMode);
    setAppModeState(chosenMode);
    setInstallBusy(true);
    setInstallLoaderExiting(false);
    setInstallStatus("WachtWijs downloaden voor offline gebruik...");
    try {
      await downloadOfflineBundle((msg) => setInstallStatus(msg));
      setInstallBusy(false);
      setInstallLoaderExiting(false);
      setNeedsWebInstall(false);
      setBootSplashExiting(false);
      setShowBootSplash(chosenMode !== "player");
    } catch (err) {
      setInstallBusy(false);
      setInstallLoaderExiting(false);
      setInstallStatus(
        `Installeren mislukt: ${err?.message || "Controleer je internetverbinding."}`
      );
    }
  }

  useEffect(() => {
    if (!editorHost || editorUser) return;
    let cancelled = false;
    apiFetch("/api/auth/setup-status")
      .then((res) => {
        if (!cancelled) setNeedsSetup(Boolean(res?.needsSetup));
      })
      .catch(() => {
        if (!cancelled) setNeedsSetup(false);
      });
    return () => {
      cancelled = true;
    };
  }, [editorHost, editorUser]);

  async function handleEditorAuthSubmit(e) {
    e.preventDefault();
    setAuthError("");
    if (needsSetup) {
      if (authPassword.length < 8) {
        setAuthError("Wachtwoord moet minimaal 8 tekens bevatten.");
        return;
      }
      if (authPassword !== authPasswordConfirm) {
        setAuthError("Wachtwoorden komen niet overeen.");
        return;
      }
    }
    setAuthBusy(true);
    try {
      const endpoint = needsSetup ? "/api/auth/setup" : "/api/auth/login";
      const payload = needsSetup
        ? {
            email: authEmail,
            password: authPassword,
            editorDomain: setupEditorDomain,
            playerDomain: setupPlayerDomain,
            githubOwner,
            githubRepo,
            githubToken,
          }
        : { email: authEmail, password: authPassword };
      const res = await apiFetch(endpoint, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setEditorToken(res.token);
      setEditorTokenState(res.token);
      setEditorUser(res.user);
      setNeedsSetup(false);
      setAuthPassword("");
      setAuthPasswordConfirm("");
    } catch (err) {
      setAuthError(err?.message || "Inloggen mislukt");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handlePairScreen(e) {
    e.preventDefault();
    setCloudStatus("Koppelen...");
    try {
      const res = await apiFetch("/api/editor/pair", {
        method: "POST",
        headers: { authorization: `Bearer ${editorToken}` },
        body: JSON.stringify({ code: pairCodeInput, name: pairNameInput || "WachtWijs Scherm" }),
      });
      setPairCodeInput("");
      setPairNameInput("");
      const devs = await apiFetch("/api/editor/devices", {
        headers: { authorization: `Bearer ${editorToken}` },
      });
      setEditorDevices(devs.devices || []);
      if (res.device?.id) {
        await handleSelectEditorDevice(res.device.id);
      } else {
        setEditorScreenReady(true);
      }
      setCloudStatus(`Scherm "${res.device?.name}" gekoppeld!`);
      setEditorPairingNew(false);
    } catch (err) {
      setCloudStatus(err?.message || "Koppelen mislukt");
    }
  }

  async function handleCreateVirtualScreen() {
    setCloudStatus("Scherm aanmaken...");
    try {
      const res = await apiFetch("/api/editor/devices", {
        method: "POST",
        headers: { authorization: `Bearer ${editorToken}` },
        body: JSON.stringify({ name: pairNameInput || "WachtWijs Scherm" }),
      });
      setPairNameInput("");
      setPairCodeInput("");
      const devs = await apiFetch("/api/editor/devices", {
        headers: { authorization: `Bearer ${editorToken}` },
      });
      setEditorDevices(devs.devices || []);
      if (res.device?.id) {
        await handleSelectEditorDevice(res.device.id);
      } else {
        setEditorScreenReady(true);
      }
      setCloudStatus(`Scherm "${res.device?.name}" aangemaakt!`);
      setEditorPairingNew(false);
    } catch (err) {
      setCloudStatus(err?.message || "Aanmaken mislukt");
    }
  }

  async function handleEditorLogout() {
    try {
      await apiFetch("/api/auth/logout", {
        method: "POST",
        headers: { authorization: `Bearer ${editorToken}` },
      });
    } catch { }
    setEditorToken("");
    setEditorTokenState("");
    setEditorUser(null);
    setEditorDevices([]);
    setSelectedDeviceId("");
    setEditorScreenReady(false);
    setEditorPairingNew(false);
    setAuthStep("email");
    setAuthCode("");
    setAuthError("");
    setCloudStatus("");
  }

  async function handleSelectEditorDevice(deviceId) {
    setSelectedDeviceId(deviceId);
    setCloudStatus("Scherm laden...");
    try {
      const res = await apiFetch(`/api/editor/devices/${deviceId}/ww`, {
        headers: { authorization: `Bearer ${editorToken}` },
      });
      if (res?.ww) {
        if (res.ww.presentation) {
          savePresentation(res.ww.presentation);
        } else if (Array.isArray(res.ww.slides)) {
          savePresentation(parseWWContent(JSON.stringify(res.ww), "cloud.ww"));
        } else {
          savePresentation(DEFAULT_PRESENTATION);
        }
        if (res.ww.settings) {
          applyFullWWSettings(res.ww.settings);
        } else if (res.ww.themeColors) {
          setThemeColors(res.ww.themeColors);
        }
      } else {
        savePresentation(DEFAULT_PRESENTATION);
        setRightSidebarEnabled(false);
        setThemeColors({ bg: "", text: "", accent: "" });
      }
      setCurrentSlideIndex(0);
      setHasUnsavedChanges(false);
      setCloudStatus("");
    } catch {
      savePresentation(DEFAULT_PRESENTATION);
      setCurrentSlideIndex(0);
      setHasUnsavedChanges(false);
      setCloudStatus("");
    }
    setEditorScreenReady(true);
  }

  async function handlePublishToScreen() {
    if (isSaving) return;
    setIsSaving(true);
    setCloudStatus("Opslaan...");
    const savingRev = localRevRef.current;
    try {
      await apiFetch("/api/editor/presentation", {
        method: "PUT",
        headers: { authorization: `Bearer ${editorToken}` },
        body: JSON.stringify(buildFullWWPayload()),
      });
      if (localRevRef.current === savingRev) {
        setHasUnsavedChanges(false);
      }
      setCloudStatus("Opgeslagen! Player werkt binnen 15 sec bij.");
    } catch (err) {
      setCloudStatus(err?.message || "Opslaan mislukt");
    } finally {
      setIsSaving(false);
    }
  }

  publishRef.current = handlePublishToScreen;

  async function handleUnpairSelectedDevice() {
    if (!selectedDeviceId) return;
    try {
      await apiFetch(`/api/editor/devices/${selectedDeviceId}`, {
        method: "DELETE",
        headers: { authorization: `Bearer ${editorToken}` },
      });
      const next = editorDevices.filter((d) => d.id !== selectedDeviceId);
      setEditorDevices(next);
      setSelectedDeviceId(next[0]?.id || "");
      setCloudStatus("Scherm ontkoppeld.");
    } catch (err) {
      setCloudStatus(err?.message || "Ontkoppelen mislukt");
    }
  }

  const slides = presentation?.slides || [];

  useEffect(() => {
    precacheSlideImages(slides);
  }, [slides]);
  const isEditingSlide =
    activePage === "slides-editor" &&
    typeof activeEditorItem === "number" &&
    Boolean(slides[activeEditorItem]);

  function isPhoneDevice() {
    if (typeof navigator === "undefined" || typeof window === "undefined") {
      return false;
    }
    return (
      /Android.*Mobile|iPhone|iPod|Windows Phone/i.test(navigator.userAgent) ||
      window.innerWidth < 768
    );
  }

  const isDocsHost =
    typeof window !== "undefined" && window.location.hostname.startsWith("docs.");
  if (isDocsHost) {
    return <DocsPage fontMode={fontMode} />;
  }

  const isQrHost =
    typeof window !== "undefined" &&
    (window.location.hostname.startsWith("qr.") ||
      window.location.hostname.startsWith("qr-") ||
      window.location.pathname === "/qr" ||
      window.location.pathname.startsWith("/qr/") ||
      (Boolean(configuredQrDomain) &&
        window.location.hostname.toLowerCase() === configuredQrDomain.toLowerCase()));
  if (isQrHost) {
    return <QrLandingPage fontMode={fontMode} />;
  }

  const isPlayerOnly = false;

  return (
    <div
      className="screen"
      data-font={fontMode}
      data-reduce-animations={perfSettings.reduceAnimations ? "true" : "false"}
      data-low-effects={perfSettings.lowEffects ? "true" : "false"}
      data-beta-ui="false"
      data-home-edit={activePage === "home" && inlineEditMode ? "true" : "false"}
      data-slide-locked="false"
      style={{ ...screenThemeStyle, "--beta-scale": betaScale }}
      onMouseDown={handleScreenMouseDown}
    >
      {autoUpdating && (
        <BootSplash
          exiting={autoUpdateFading}
          fadeToBlack
          statusLines={[autoUpdateStatus || "Bezig met updaten..."]}
        />
      )}
      {showBootSplash && !autoUpdating && (
        <BootSplash
          exiting={bootSplashExiting}
          statusLines={[
            !isOnline ? "Je bent offline" : "",
            githubUpdateInfo?.available
              ? `Update beschikbaar (v${githubUpdateInfo.version})`
              : updateAvailable
                ? "Update beschikbaar"
                : "",
          ].filter(Boolean)}
        />
      )}
      {!isPlayerOnly && !installHost && !(activePage === "home" && inlineEditMode) && (
        <header
          className={`toolbar top-toolbar ${topToolbarVisible ? "visible" : ""}`}
          data-tauri-drag-region
          onMouseDown={async (e) => {
            if (e.button !== 0 || e.detail > 1) return;
            if (e.target !== e.currentTarget) return;
            if (!isTauriEnv()) return;
            try {
              await getCurrentWindow().startDragging();
            } catch {
              try {
                await invoke("window_action", { action: "drag" });
              } catch { }
            }
          }}
        >
          <div className="toolbar-status-group">
            {!isOnline && (
              <span
                className="toolbar-btn toolbar-circle-offline"
                title="Offline (geen internetverbinding)"
                aria-label="Offline"
              >
                <span className="material-symbols-rounded" aria-hidden="true">
                  cloud_off
                </span>
              </span>
            )}
            {isTauriEnv() && githubUpdateInfo?.available && (
              <button
                type="button"
                className="toolbar-btn toolbar-circle-update"
                title={`Update beschikbaar: v${githubUpdateInfo.version}`}
                aria-label={`Update beschikbaar: v${githubUpdateInfo.version}`}
                onClick={() => {
                  setInlineEditMode(false);
                  setActivePage("settings");
                  setActiveSettingsTab("updates");
                }}
              >
                <span className="material-symbols-rounded" aria-hidden="true">
                  system_update
                </span>
              </button>
            )}
          </div>
          <div className="toolbar-group">
            <button
              type="button"
              className="toolbar-btn"
              title="Volledig scherm"
              aria-label="Volledig scherm"
              onClick={handleFullscreen}
            >
              <span className="material-symbols-rounded" aria-hidden="true">
                fullscreen
              </span>
            </button>

            {isTauriEnv() && (
              <>
                <button
                  type="button"
                  className="toolbar-btn"
                  title="Minimaliseren"
                  aria-label="Minimaliseren"
                  onClick={handleMinimize}
                >
                  <span className="material-symbols-rounded" aria-hidden="true">
                    remove
                  </span>
                </button>

                <button
                  type="button"
                  className="toolbar-btn"
                  title="Maximaliseren"
                  aria-label="Maximaliseren"
                  onClick={handleMaximize}
                >
                  <span className="material-symbols-rounded" aria-hidden="true">
                    crop_square
                  </span>
                </button>

                <button
                  type="button"
                  className="toolbar-btn"
                  title="Sluiten"
                  aria-label="Sluiten"
                  onClick={handleClose}
                >
                  <span className="material-symbols-rounded" aria-hidden="true">
                    close
                  </span>
                </button>
              </>
            )}
          </div>
        </header>
      )}

      <div className="workspace-row">
        {activePage === "settings" && (
          <SettingsSidebar
            activeTab={activeSettingsTab}
            onSelectTab={setActiveSettingsTab}
            updateInfo={githubUpdateInfo}
            currentVersion={appVersion}
          />
        )}

        {activePage === "store" && (
          <StoreSidebar
            activeTab={activeStoreTab}
            onSelectTab={setActiveStoreTab}
            installedCount={installedApps.length}
            customApps={customApps}
          />
        )}

        <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0, minHeight: 0, gap: 10 }}>
          <div className="beta-canvas-frame" style={{ display: "flex", flex: 1, minWidth: 0, minHeight: 0, position: "relative" }}>
            <div className="beta-canvas-inner">
              <div className="main-column">
                <div className="content-row">
                  <main className="content-box">

                      {activePage === "settings" && (
                        <SettingsContent
                          activeTab={activeSettingsTab}
                          updateInfo={githubUpdateInfo}
                          currentVersion={appVersion}
                          onUpdateInfoChange={(info) => {
                            setGithubUpdateInfo(info);
                            setUpdateAvailable(Boolean(info?.available));
                          }}
                          configuredEditorDomain={configuredEditorDomain}
                          configuredPlayerDomain={configuredPlayerDomain}
                          configuredQrDomain={configuredQrDomain}
                          onSaveDomains={async ({ editorDomain, playerDomain, qrDomain }) => {
                            const res = await apiFetch("/api/editor/domains", {
                              method: "PUT",
                              headers: { authorization: `Bearer ${editorToken}` },
                              body: JSON.stringify({ editorDomain, playerDomain, qrDomain }),
                            });
                            setConfiguredEditorDomain(String(res?.editorDomain || "").toLowerCase());
                            setConfiguredPlayerDomain(String(res?.playerDomain || "").toLowerCase());
                            setConfiguredQrDomain(String(res?.qrDomain || "").toLowerCase());
                          }}
                          fontMode={fontMode}
                          onChangeFontMode={handleChangeFontMode}
                          perfSettings={perfSettings}
                          onChangePerfSettings={handleChangePerfSettings}
                          themeColors={themeColors}
                          onChangeThemeColor={(key, hex) =>
                            setThemeColors((prev) => ({ ...prev, [key]: hex }))
                          }
                          onResetThemeColors={() =>
                            setThemeColors({ bg: "#f4f3ee", text: "#181816", accent: "#2563eb" })
                          }
                          weatherCity={weatherCity}
                          onChangeWeatherCity={handleChangeWeatherCity}
                          weatherCountry={weatherCountry}
                          onChangeWeatherCountry={handleChangeWeatherCountry}
                          weatherUseFahrenheit={weatherFahrenheit}
                          onToggleWeatherFahrenheit={handleToggleWeatherFahrenheit}
                          intervalSeconds={intervalSeconds}
                          onChangeIntervalSeconds={handleChangeInterval}
                          disableSlideTimer={disableSlideTimer}
                          idleReturnSeconds={idleReturnSeconds}
                          onChangeIdleReturnSeconds={handleChangeIdleReturnSeconds}
                          onToggleDisableSlideTimer={() => {
                            setDisableSlideTimer((prev) => {
                              const next = !prev;
                              try {
                                localStorage.setItem("wachtwijs_disable_slide_timer", String(next));
                              } catch { }
                              return next;
                            });
                          }}
                        />
                      )}

                      {activePage === "weather-app" && (
                        <div className="editor-panel">
                          <div className="editor-header">
                            <h2>Weer</h2>
                          </div>

                          <div className="m3-settings-list">
                            <div className="m3-section">
                              <span className="m3-section-title">Locatie</span>
                              <div className="m3-group">
                                <label className="m3-row">
                                  <div className="m3-row-text">
                                    <span className="m3-row-title">Woonplaats</span>
                                    <input
                                      type="text"
                                      className="m3-inline-input"
                                      value={weatherCity}
                                      onChange={(e) =>
                                        handleChangeWeatherCity(e.target.value)
                                      }
                                    />
                                  </div>
                                </label>

                                <label className="m3-row">
                                  <div className="m3-row-text">
                                    <span className="m3-row-title">Land</span>
                                    <input
                                      type="text"
                                      className="m3-inline-input"
                                      value={weatherCountry}
                                      onChange={(e) =>
                                        handleChangeWeatherCountry(e.target.value)
                                      }
                                    />
                                  </div>
                                </label>
                              </div>
                            </div>

                            <div className="m3-section">
                              <span className="m3-section-title">Weergave</span>
                              <div className="m3-group">
                                <div
                                  className="m3-row m3-row-interactive"
                                  onClick={handleToggleWeatherFahrenheit}
                                  role="switch"
                                  aria-checked={weatherFahrenheit}
                                  tabIndex={0}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter" || e.key === " ") {
                                      e.preventDefault();
                                      handleToggleWeatherFahrenheit();
                                    }
                                  }}
                                >
                                  <div className="m3-row-text">
                                    <span className="m3-row-title">Fahrenheit</span>
                                  </div>
                                  <div className="m3-row-End">
                                    <button
                                      type="button"
                                      className={`m3-switch ${weatherFahrenheit ? "checked" : ""}`}
                                      aria-label="Fahrenheit"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleToggleWeatherFahrenheit();
                                      }}
                                    >
                                      <span className="m3-switch-thumb">
                                        <span
                                          className="material-symbols-rounded"
                                          aria-hidden="true"
                                        >
                                          {weatherFahrenheit ? "check" : "close"}
                                        </span>
                                      </span>
                                    </button>
                                  </div>
                                </div>

                                <div
                                  className="m3-row m3-row-interactive"
                                  onClick={handleToggleWeatherLightning}
                                  role="switch"
                                  aria-checked={weatherLightning}
                                  tabIndex={0}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter" || e.key === " ") {
                                      e.preventDefault();
                                      handleToggleWeatherLightning();
                                    }
                                  }}
                                >
                                  <div className="m3-row-text">
                                    <span className="m3-row-title">Bliksemgloed bij onweer</span>
                                    <span className="m3-row-subtitle">
                                      Uit laten bij gevoeligheid voor lichtflitsen (epilepsie)
                                    </span>
                                  </div>
                                  <div className="m3-row-End">
                                    <button
                                      type="button"
                                      className={`m3-switch ${weatherLightning ? "checked" : ""}`}
                                      aria-label="Bliksemgloed"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleToggleWeatherLightning();
                                      }}
                                    >
                                      <span className="m3-switch-thumb">
                                        <span
                                          className="material-symbols-rounded"
                                          aria-hidden="true"
                                        >
                                          {weatherLightning ? "check" : "close"}
                                        </span>
                                      </span>
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </div>

                            <div className="m3-section">
                              <span className="m3-section-title">Weer testen</span>
                              <div className="m3-group">
                                <div className="m3-row">
                                  <div className="m3-row-text">
                                    <span className="m3-row-title">Testweer</span>
                                    <div className="weather-test-chips">
                                      {WEATHER_TEST_OPTIONS.map((o) => (
                                        <button
                                          key={o.id}
                                          type="button"
                                          className={`weather-test-chip ${weatherTest === o.id ? "active" : ""}`}
                                          onClick={() => setWeatherTest(o.id)}
                                        >
                                          {o.label}
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      {activePage === "theme-app" && (
                        <div className="editor-panel">
                          <div className="editor-header">
                            <h2>Thema</h2>
                          </div>

                          <div className="m3-settings-list">
                            <div className="m3-section">
                              <span className="m3-section-title">Thema&apos;s</span>
                              <div className="theme-preset-grid">
                                {THEME_PRESETS.map((preset) => {
                                  const isActive =
                                    (themeColors.bg || "").toLowerCase() === preset.bg.toLowerCase() &&
                                    (themeColors.text || "").toLowerCase() === preset.text.toLowerCase() &&
                                    (themeColors.accent || "").toLowerCase() === preset.accent.toLowerCase();
                                  return (
                                    <button
                                      key={preset.id}
                                      type="button"
                                      className={`theme-preset-card${isActive ? " is-active" : ""}`}
                                      onClick={() =>
                                        updateThemeColors({
                                          bg: preset.bg,
                                          text: preset.text,
                                          accent: preset.accent,
                                        })
                                      }
                                    >
                                      <div
                                        className="theme-preset-preview"
                                        style={{ background: preset.bg }}
                                      >
                                        <span
                                          className="theme-preset-preview-bar"
                                          style={{ background: preset.text }}
                                        />
                                        <span
                                          className="theme-preset-preview-accent"
                                          style={{ background: preset.accent }}
                                        />
                                      </div>
                                      <span className="theme-preset-name">{preset.name}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <div className="m3-section">
                              <span className="m3-section-title">Kleuren voor dia&apos;s &amp; zijbalk</span>
                              <div className="m3-group">
                                <WatchColorRow
                                  title="Achtergrondkleur"
                                  presets={WATCH_COLOR_PRESETS}
                                  value={themeColors.bg || ""}
                                  onPick={(hex) => updateThemeColors({ bg: hex })}
                                  onReset={() => updateThemeColors({ bg: "" })}
                                />
                                <WatchColorRow
                                  title="Tekstkleur"
                                  presets={WATCH_ACCENT_PRESETS}
                                  value={themeColors.text || ""}
                                  onPick={(hex) => updateThemeColors({ text: hex })}
                                  onReset={() => updateThemeColors({ text: "" })}
                                />
                                <WatchColorRow
                                  title="Accentkleur"
                                  presets={WATCH_ACCENT_PRESETS}
                                  value={themeColors.accent || ""}
                                  onPick={(hex) => updateThemeColors({ accent: hex })}
                                  onReset={() => updateThemeColors({ accent: "" })}
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      {activePage === "store" && (
                        <StoreContent
                          activeTab={activeStoreTab}
                          installedApps={installedApps}
                          customApps={customApps}
                          onInstallApp={handleInstallApp}
                          onUninstallApp={handleUninstallApp}
                          onAddCustomApp={handleAddCustomApp}
                          onUpdateCustomApp={handleUpdateCustomApp}
                          onDeleteCustomApp={handleDeleteCustomApp}
                          onOpenApp={(app) => {
                            setInlineEditMode(false);
                            setActivePage(app.page);
                          }}
                        />
                      )}

                      {activeWebApp && (
                        <CustomWebApp
                          app={activeWebApp}
                          isCatalogApp={activeWebIsCatalog}
                          obscured={
                            appMenuOpen ||
                            appSheetPulling ||
                            webSettingsOpen ||
                            Boolean(bottomSheetMode)
                          }
                          topToolbarVisible={topToolbarVisible}
                          reloadNonce={webReloadNonce}
                          settingsOpen={webSettingsOpen}
                          onCloseSettings={() => setWebSettingsOpen(false)}
                          onUpdateApp={
                            activeWebIsCatalog ? handleUpdateStoreWebOverride : handleUpdateCustomApp
                          }
                          onDeleteApp={
                            activeWebIsCatalog ? handleUninstallApp : handleDeleteCustomApp
                          }
                        />
                      )}

                      {activePage === "home-assistant" && installedApps.includes("home-assistant") && (
                        <HomeAssistantApp
                          viewMode="web"
                          selectedRoomId={haSelectedRoomId}
                          hiddenEntities={haHiddenEntities}
                          onHideEntity={handleHideHaEntity}
                          onUnhideEntity={handleUnhideHaEntity}
                          onRoomsMetaChange={setHaRoomsMeta}
                          reloadNonce={haReloadNonce}
                          settingsOpen={haSettingsOpen}
                          onOpenSettings={() => setHaSettingsOpen(true)}
                          onCloseSettings={() => setHaSettingsOpen(false)}
                          onConnectionChange={setHaConnected}
                        />
                      )}

                      {activePage === "home" && (
                        <SlidePlayer
                          presentation={
                            !inlineEditMode && slides.some((s) => !s.hidden)
                              ? { ...presentation, slides: slides.filter((s) => !s.hidden) }
                              : presentation
                          }
                          currentIndex={currentSlideIndex}
                          onSelectIndex={setCurrentSlideIndex}
                          swipeEnabled={!bottomSheetMode && !appMenuOpen}
                          editMode={inlineEditMode}
                          onEnterEditMode={() => setInlineEditMode(true)}
                          onExitEditMode={() => setInlineEditMode(false)}
                          onEditSlide={(idx) => {
                            setCurrentSlideIndex(idx);
                            setBottomSheetMode("edit");
                          }}
                          onDeleteSlide={(idx) => {
                            const curSlides = presentation?.slides || [];
                            if (curSlides.length <= 1) return;
                            const nextSlides = curSlides.filter((_, i) => i !== idx);
                            savePresentation({ ...presentation, slides: nextSlides });
                            setCurrentSlideIndex(Math.min(idx, nextSlides.length - 1));
                          }}
                          onLoadWWFile={handleLoadWWFile}
                          reduceAnimations={perfSettings.reduceAnimations}
                          disableTransitions={perfSettings.disableSlideTransitions}
                          editable={false}
                          onUpdateSlide={(changes) => {
                            const nextSlides = (presentation?.slides || []).map((s, i) =>
                              i === currentSlideIndex ? { ...s, ...changes } : s
                            );
                            savePresentation({ ...presentation, slides: nextSlides });
                          }}
                        />
                      )}
                    </main>

                    {activePage === "home" && !inlineEditMode && (
                      <SlideSplitImageBox
                        slide={
                          (() => {
                            const list =
                              !inlineEditMode && slides.some((s) => !s.hidden)
                                ? slides.filter((s) => !s.hidden)
                                : slides;
                            return list[
                              Math.min(
                                currentSlideIndex,
                                Math.max(0, (list.length || 1) - 1)
                              )
                            ];
                          })()
                        }
                        editable={inlineEditMode}
                        onUpdate={(changes) => {
                          const nextSlides = (presentation?.slides || []).map((s, i) =>
                            i === currentSlideIndex ? { ...s, ...changes } : s
                          );
                          savePresentation({ ...presentation, slides: nextSlides });
                        }}
                      />
                    )}

                  </div>
                </div>
            </div>
          </div>

          {!inlineEditMode && !installHost && (() => {
            const visibleSlides = slides.some((s) => !s.hidden)
              ? slides.filter((s) => !s.hidden)
              : slides;
            const safeIdx = Math.max(0, Math.min(currentSlideIndex, Math.max(0, visibleSlides.length - 1)));
            return (
              <div className="bottom-dock-row">
                <div className="bottom-dock-left">
                  <button
                    type="button"
                    className={`bottom-dock-app-btn${appMenuOpen ? " is-active" : ""}`}
                    title="Apps"
                    aria-label="Apps"
                    aria-expanded={appMenuOpen}
                    onClick={() => setAppMenuOpen((prev) => !prev)}
                  >
                    <span className="material-symbols-rounded" aria-hidden="true">
                      apps
                    </span>
                  </button>
                </div>

                <div className="bottom-dock-center">
                  {activePage === "home" && visibleSlides.length > 1 && (
                    <div
                      className="slide-progress-box slide-nav-dock"
                      role="tablist"
                      aria-label="Dia-navigatie"
                    >
                      {visibleSlides.map((s, idx) => (
                        <button
                          key={s.id || idx}
                          type="button"
                          role="tab"
                          aria-selected={idx === safeIdx}
                          aria-label={`Ga naar dia ${idx + 1}`}
                          title={s.title || `Dia ${idx + 1}`}
                          className={`slide-nav-dot${idx === safeIdx ? " is-active" : ""}`}
                          onClick={() => setCurrentSlideIndex(idx)}
                        />
                      ))}
                    </div>
                  )}
                </div>

                <div className="bottom-dock-right">
                  {activePage === "home-assistant" && installedApps.includes("home-assistant") && (
                    <>
                      {haConnected && (
                        <button
                          type="button"
                          className="bottom-dock-app-btn"
                          title="Vernieuwen"
                          aria-label="Home Assistant vernieuwen"
                          onClick={() => setHaReloadNonce((n) => n + 1)}
                        >
                          <span className="material-symbols-rounded" aria-hidden="true">
                            refresh
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        className="bottom-dock-app-btn"
                        title="Home Assistant instellen"
                        aria-label="Home Assistant instellen"
                        onClick={() => setHaSettingsOpen(true)}
                      >
                        <span className="material-symbols-rounded" aria-hidden="true">
                          tune
                        </span>
                      </button>
                    </>
                  )}
                  {activeWebApp && (
                    <>
                      {isTauriEnv() && (
                        <button
                          type="button"
                          className="bottom-dock-app-btn"
                          title="Terug"
                          aria-label={`${activeWebApp.name} terug`}
                          onClick={() => invoke("web_webview_back").catch(() => {})}
                        >
                          <span className="material-symbols-rounded" aria-hidden="true">
                            arrow_back
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        className="bottom-dock-app-btn"
                        title="Vernieuwen"
                        aria-label={`${activeWebApp.name} vernieuwen`}
                        onClick={() => setWebReloadNonce((n) => n + 1)}
                      >
                        <span className="material-symbols-rounded" aria-hidden="true">
                          refresh
                        </span>
                      </button>
                      <button
                        type="button"
                        className="bottom-dock-app-btn"
                        title={`${activeWebApp.name} instellen`}
                        aria-label={`${activeWebApp.name} instellen`}
                        onClick={() => setWebSettingsOpen(true)}
                      >
                        <span className="material-symbols-rounded" aria-hidden="true">
                          tune
                        </span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })()}

          {activePage === "home" && inlineEditMode && (() => {
            const totalSlides = slides.length;
            const safeIdx = totalSlides > 0 ? Math.min(currentSlideIndex, totalSlides - 1) : 0;
            return (
              <>
                <div className="home-edit-top-bar">
                  <button
                    type="button"
                    className="home-edit-pill"
                    onClick={() => setBottomSheetMode("reorder")}
                    title="Pagina-overzicht & volgorde"
                  >
                    Pagina {safeIdx + 1} / {totalSlides}
                  </button>
                  <div className="home-edit-top-actions">
                    <button
                      type="button"
                      className="home-edit-icon-btn"
                      title="Nieuwe pagina"
                      aria-label="Nieuwe pagina"
                      onClick={() => setBottomSheetMode("add")}
                    >
                      <span className="material-symbols-rounded" aria-hidden="true">
                        add
                      </span>
                    </button>
                    <button
                      type="button"
                      className="home-edit-pill"
                      onClick={() => setInlineEditMode(false)}
                    >
                      Klaar
                    </button>
                  </div>
                </div>

                <div className="home-edit-bottom-spacer" aria-hidden="true" />
              </>
            );
          })()}

        </div>
      </div>
      {(() => {
        const appItems = [
          ...(activePage !== "home"
            ? [
                {
                  id: "home",
                  label: "Scherm",
                  subtitle: "Terug naar het hoofdscherm",
                  logo: homeAppLogo,
                  active: false,
                  onClick: () => {
                    setAppMenuOpen(false);
                    setInlineEditMode(false);
                    setActivePage("home");
                  },
                },
              ]
            : []),
          ...STORE_APPS.filter((app) => installedApps.includes(app.id)).map((app) => ({
            id: app.id,
            label: app.name,
            subtitle: app.description,
            storeApp: app,
            active: activePage === app.page,
            onClick: () => {
              setAppMenuOpen(false);
              setInlineEditMode(false);
              setActivePage(app.page);
            },
          })),
          ...customApps.map((app) => ({
            id: app.id,
            label: app.name,
            subtitle: app.url,
            customApp: app,
            active: activePage === `custom:${app.id}`,
            onClick: () => {
              setAppMenuOpen(false);
              setInlineEditMode(false);
              setActivePage(`custom:${app.id}`);
            },
          })),
          {
            id: "store",
            label: "Store",
            subtitle: "Apps downloaden en beheren",
            logo: storeAppLogo,
            active: activePage === "store",
            onClick: () => {
              setAppMenuOpen(false);
              setInlineEditMode(false);
              setActivePage("store");
            },
          },
          {
            id: "settings",
            label: "Instellingen",
            subtitle: "Thema, weer en over Renev View",
            logo: settingsAppLogo,
            active: activePage === "settings",
            onClick: () => {
              setAppMenuOpen(false);
              handleSettings();
            },
          },
        ];

        const configWidget =
          appDrawerSubView && typeof appDrawerSubView === "object"
            ? appMenuWidgets.find((w) => w.id === appDrawerSubView.widgetId) || null
            : null;

        const sheetTitle =
          appDrawerSubView === "gallery"
            ? "Widget toevoegen"
            : configWidget
              ? "Widget bewerken"
              : appDrawerEditMode
                ? "Indeling bewerken"
                : "Apps";

        const headerAction = appDrawerSubView ? (
          <button
            type="button"
            className="app-sheet-header-pill-btn"
            onClick={() => setAppDrawerSubView(null)}
          >
            <span className="material-symbols-rounded" style={{ fontSize: 18 }}>
              arrow_back
            </span>
            Terug
          </button>
        ) : (
          <div className="app-sheet-header-actions">
            <button
              type="button"
              className="app-sheet-header-icon-btn"
              title="Widget toevoegen"
              aria-label="Widget toevoegen"
              onClick={() => setAppDrawerSubView("gallery")}
            >
              <span className="material-symbols-rounded" style={{ fontSize: 20 }}>
                add
              </span>
            </button>
            {appDrawerEditMode ? (
              <button
                type="button"
                className="app-sheet-header-pill-btn is-primary"
                onClick={() => setAppDrawerEditMode(false)}
              >
                Klaar
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="app-sheet-header-icon-btn"
                  title="Bewerken"
                  aria-label="Bewerken"
                  onClick={() => setAppDrawerEditMode(true)}
                >
                  <span className="material-symbols-rounded" style={{ fontSize: 18 }}>
                    edit
                  </span>
                </button>
                <button
                  type="button"
                  title="Sluiten"
                  aria-label="Sluiten"
                  onClick={() => setAppMenuOpen(false)}
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: "999px",
                    border: "none",
                    background: "#141414",
                    color: "#ffffff",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                  }}
                >
                  <span className="material-symbols-rounded" style={{ fontSize: 18 }}>
                    close
                  </span>
                </button>
              </>
            )}
          </div>
        );

        return (
          <BottomSheet
            open={appMenuOpen}
            onOpen={() => setAppMenuOpen(true)}
            onClose={() => setAppMenuOpen(false)}
            swipeControllerRef={appSheetControllerRef}
            title={sheetTitle}
            headerAction={headerAction}
            maxWidth={600}
          >
            {appDrawerSubView === "gallery" ? (
              <div className="app-widget-gallery">
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 13, opacity: 0.72, fontWeight: 500 }}>
                    Kies een formaat en tik op een widget
                  </span>
                  <ChipGroup
                    options={WIDGET_SIZES}
                    value={galleryWidgetSize}
                    onChange={setGalleryWidgetSize}
                  />
                </div>
                <div className="app-widget-gallery-grid">
                  {WIDGET_TYPES.map((wt) => {
                    const previewWidget = {
                      id: `preview-${wt.type}`,
                      type: wt.type,
                      size: galleryWidgetSize,
                      ...(wt.type === "weather" ? { location: weatherCity || "Amsterdam" } : {}),
                      ...(wt.type === "note" ? { title: "Notitie", text: "Tik om aan te passen" } : {}),
                      ...(wt.type === "ha-action" ? { entityId: "", label: "Lamp / Scène" } : {}),
                    };
                    return (
                      <button
                        key={wt.type}
                        type="button"
                        className="app-widget-gallery-card"
                        onClick={() => {
                          const nextItem = {
                            id: `app-w-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                            type: wt.type,
                            size: galleryWidgetSize,
                            ...(wt.type === "weather" ? { location: weatherCity || "Amsterdam" } : {}),
                            ...(wt.type === "note" ? { title: "Notitie", text: "" } : {}),
                            ...(wt.type === "ha-action" ? { entityId: "", label: "" } : {}),
                          };
                          saveAppMenuWidgets([...appMenuWidgets, nextItem]);
                          if (wt.type === "weather" || wt.type === "note" || wt.type === "ha-action") {
                            setAppDrawerSubView({ type: "config", widgetId: nextItem.id });
                          } else {
                            setAppDrawerSubView(null);
                          }
                        }}
                      >
                        <div className="app-widget-gallery-preview">
                          <WidgetTile widget={previewWidget} compact disableAction />
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 600, fontSize: 14 }}>
                          <span className="material-symbols-rounded" style={{ fontSize: 18 }}>
                            {wt.icon}
                          </span>
                          <span>{wt.label}</span>
                        </div>
                        <span style={{ fontSize: 12, opacity: 0.7 }}>{wt.description}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : configWidget ? (
              (() => {
                const updateConfigWidget = (patch) => {
                  saveAppMenuWidgets(
                    appMenuWidgets.map((item) =>
                      item.id === configWidget.id ? { ...item, ...patch } : item
                    )
                  );
                };
                const curSize =
                  configWidget.size === "1x1" || configWidget.size === "2x1"
                    ? configWidget.size
                    : "2x2";
                const meta =
                  WIDGET_TYPES.find((t) => t.type === configWidget.type) || WIDGET_TYPES[0];
                return (
                  <div className="app-sheet-widgets-editor">
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "center",
                        padding: "6px 0",
                      }}
                    >
                      <div
                        style={{
                          width: curSize === "1x1" ? 124 : 260,
                          height: curSize === "2x2" ? 240 : 120,
                        }}
                      >
                        <WidgetTile widget={configWidget} compact disableAction />
                      </div>
                    </div>

                    <SettingsSection title={meta.label}>
                      <SettingsRow title="Formaat" stacked>
                        <ChipGroup
                          options={WIDGET_SIZES}
                          value={curSize}
                          onChange={(size) => updateConfigWidget({ size })}
                        />
                      </SettingsRow>

                      {configWidget.type === "weather" && (
                        <SettingsRow title="Stad" stacked>
                          <input
                            type="text"
                            value={configWidget.location || ""}
                            onChange={(e) => updateConfigWidget({ location: e.target.value })}
                            placeholder="Stad (bijv. Amsterdam)"
                            style={{ background: "transparent", border: "none", outline: "none", color: "inherit", fontSize: 15, width: "100%" }}
                          />
                        </SettingsRow>
                      )}

                      {configWidget.type === "note" && (
                        <>
                          <SettingsRow title="Titel" stacked>
                            <input
                              type="text"
                              value={configWidget.title || ""}
                              onChange={(e) => updateConfigWidget({ title: e.target.value })}
                              placeholder="Titel"
                              style={{ background: "transparent", border: "none", outline: "none", color: "inherit", fontSize: 15, width: "100%" }}
                            />
                          </SettingsRow>
                          <SettingsRow title="Tekst" stacked>
                            <input
                              type="text"
                              value={configWidget.text || ""}
                              onChange={(e) => updateConfigWidget({ text: e.target.value })}
                              placeholder="Tekst"
                              style={{ background: "transparent", border: "none", outline: "none", color: "inherit", fontSize: 15, width: "100%" }}
                            />
                          </SettingsRow>
                        </>
                      )}

                      {configWidget.type === "ha-action" && (
                        <>
                          {haEntitiesList.length > 0 && (
                            <SettingsRow title="Apparaat of scène" stacked>
                              <select
                                value={configWidget.entityId || ""}
                                onChange={(e) => {
                                  const eid = e.target.value;
                                  const found = haEntitiesList.find((s) => s.entity_id === eid);
                                  updateConfigWidget({
                                    entityId: eid,
                                    label: configWidget.label || found?.attributes?.friendly_name || "",
                                  });
                                }}
                                style={{ background: "transparent", border: "none", outline: "none", color: "inherit", fontSize: 15, width: "100%" }}
                              >
                                <option value="">Kies een apparaat of scène…</option>
                                {haEntitiesList.map((s) => (
                                  <option key={s.entity_id} value={s.entity_id}>
                                    {s.attributes?.friendly_name || s.entity_id} ({s.entity_id})
                                  </option>
                                ))}
                              </select>
                            </SettingsRow>
                          )}
                          <SettingsRow title="Entity ID" stacked>
                            <input
                              type="text"
                              value={configWidget.entityId || ""}
                              onChange={(e) => updateConfigWidget({ entityId: e.target.value })}
                              placeholder="Bijv. light.woonkamer"
                              style={{ background: "transparent", border: "none", outline: "none", color: "inherit", fontSize: 15, width: "100%" }}
                            />
                          </SettingsRow>
                          <SettingsRow title="Naam (optioneel)" stacked>
                            <input
                              type="text"
                              value={configWidget.label || ""}
                              onChange={(e) => updateConfigWidget({ label: e.target.value })}
                              placeholder="Weergavenaam"
                              style={{ background: "transparent", border: "none", outline: "none", color: "inherit", fontSize: 15, width: "100%" }}
                            />
                          </SettingsRow>
                        </>
                      )}
                    </SettingsSection>

                    <div className="app-sheet-footer">
                      <button
                        type="button"
                        className="m3-row-action-btn store-danger-btn"
                        onClick={() => {
                          saveAppMenuWidgets(
                            appMenuWidgets.filter((item) => item.id !== configWidget.id)
                          );
                          setAppDrawerSubView(null);
                        }}
                      >
                        Verwijderen
                      </button>
                      <button
                        type="button"
                        className="m3-row-action-btn store-install-btn"
                        onClick={() => setAppDrawerSubView(null)}
                      >
                        Gereed
                      </button>
                    </div>
                  </div>
                );
              })()
            ) : (
              <>
                <div
                  ref={appGridRef}
                  data-no-sheet-swipe="true"
                  className={`app-sheet-grid${appDrawerEditMode ? " is-edit-mode" : ""}`}
                >
                  {(() => {
                    const defaultEntries = [
                      ...appMenuWidgets.map((w, idx) => {
                        const wSize =
                          w?.size === "1x1" || w?.size === "2x1" ? w.size : "2x2";
                        return {
                          key: `widget:${w.id || idx}`,
                          kind: "widget",
                          wSize,
                          w: wSize === "2x1" || wSize === "2x2" ? 2 : 1,
                          h: wSize === "2x2" ? 2 : 1,
                          widget: w,
                        };
                      }),
                      ...appItems.map((item) => ({
                        key: `app:${item.id}`,
                        kind: "app",
                        w: 1,
                        h: 1,
                        item,
                      })),
                    ];

                    const { placed, occupied, maxRow } = computeAppGridLayout(
                      defaultEntries,
                      appGridLayout
                    );
                    const totalRows = Math.max(
                      appDrawerEditMode || appDragKey ? 4 : 1,
                      maxRow + (appDrawerEditMode || appDragKey ? 1 : 0)
                    );
                    const draggedItem = appDragKey
                      ? placed.find((p) => p.key === appDragKey) || null
                      : null;

                    const emptyCells = [];
                    for (let r = 0; r < totalRows; r++) {
                      for (let c = 0; c < 4; c++) {
                        if (!occupied.has(`${c},${r}`)) {
                          emptyCells.push(
                            <div
                              key={`empty-${c}-${r}`}
                              aria-hidden="true"
                              className={`app-sheet-empty-cell${appDrawerEditMode || appDragKey ? " is-visible" : ""}`}
                              style={{ gridColumn: c + 1, gridRow: r + 1 }}
                            />
                          );
                        }
                      }
                    }

                    return (
                      <>
                        {emptyCells}
                        {draggedItem && appDropTarget && (
                          <div
                            aria-hidden="true"
                            className="app-sheet-drop-preview"
                            style={{
                              gridColumn: `${appDropTarget.col + 1} / span ${draggedItem.w}`,
                              gridRow: `${appDropTarget.row + 1} / span ${draggedItem.h}`,
                            }}
                          />
                        )}
                        {placed.map((entry) => {
                          const isDragging = appDragKey === entry.key;
                          const gridStyle = {
                            gridColumn: `${entry.col + 1} / span ${entry.w}`,
                            gridRow: `${entry.row + 1} / span ${entry.h}`,
                            ...(isDragging
                              ? {
                                  transform: `translate3d(${appDragOffset.x}px, ${appDragOffset.y}px, 0) scale(1.05)`,
                                }
                              : {}),
                          };
                          const dragProps = {
                            "data-app-grid-key": entry.key,
                            "data-no-sheet-swipe": "true",
                            style: gridStyle,
                            onPointerDown: (e) => startAppGridPointerDrag(e, entry, placed),
                          };

                          if (entry.kind === "widget") {
                            const { widget, wSize } = entry;
                            return (
                              <div
                                key={entry.key}
                                className={`app-sheet-widget-slot app-sheet-widget-${wSize}${isDragging ? " is-dragging" : ""}`}
                                {...dragProps}
                              >
                                <WidgetTile
                                  widget={widget}
                                  compact
                                  disableAction={appDrawerEditMode}
                                />
                                {appDrawerEditMode && (
                                  <>
                                    <button
                                      type="button"
                                      className="app-sheet-remove-badge"
                                      title="Widget verwijderen"
                                      aria-label="Widget verwijderen"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        saveAppMenuWidgets(
                                          appMenuWidgets.filter((item) => item.id !== widget.id)
                                        );
                                      }}
                                    >
                                      <span className="material-symbols-rounded" aria-hidden="true">
                                        remove
                                      </span>
                                    </button>
                                    <div
                                      className="app-sheet-widget-edit-overlay"
                                      role="button"
                                      tabIndex={0}
                                      aria-label="Widget bewerken"
                                      onClick={() => {
                                        if (appDragSuppressClickRef.current) return;
                                        setAppDrawerSubView({ type: "config", widgetId: widget.id });
                                      }}
                                      onKeyDown={(e) => {
                                        if (e.key === "Enter" || e.key === " ") {
                                          e.preventDefault();
                                          setAppDrawerSubView({ type: "config", widgetId: widget.id });
                                        }
                                      }}
                                    >
                                      <span className="app-sheet-widget-edit-chip">
                                        <span className="material-symbols-rounded" style={{ fontSize: 13 }}>
                                          tune
                                        </span>
                                        {wSize === "1x1" ? "1×1" : wSize === "2x1" ? "2×1" : "2×2"}
                                      </span>
                                    </div>
                                  </>
                                )}
                              </div>
                            );
                          }

                          const { item } = entry;
                          return (
                            <button
                              key={entry.key}
                              type="button"
                              title={item.label}
                              aria-label={item.label}
                              className={`app-sheet-tile${item.active ? " is-active" : ""}${isDragging ? " is-dragging" : ""}`}
                              onClick={() => {
                                if (appDragSuppressClickRef.current || appDrawerEditMode) return;
                                item.onClick();
                              }}
                              {...dragProps}
                            >
                              <span
                                className={`app-sheet-tile-circle${item.iconSymbol ? " app-sheet-icon-home" : ""}${item.customApp || (item.storeApp && !item.storeApp.logo) ? " has-custom-app" : ""}`}
                              >
                                {item.iconSymbol ? (
                                  <span className="material-symbols-rounded" aria-hidden="true">
                                    {item.iconSymbol}
                                  </span>
                                ) : item.storeApp ? (
                                  <StoreAppIcon app={item.storeApp} />
                                ) : item.customApp ? (
                                  <StoreAppIcon app={item.customApp} />
                                ) : (
                                  <img src={item.logo} alt="" />
                                )}
                              </span>
                            </button>
                          );
                        })}
                      </>
                    );
                  })()}
                </div>
                <div className="app-sheet-footer">
                  <span style={{ fontSize: 12, opacity: 0.6 }}>
                    {appDrawerEditMode
                      ? "Sleep om te verplaatsen • Tik op een widget om aan te passen"
                      : "Houd ingedrukt om te bewerken of te verplaatsen"}
                  </span>
                  <button
                    type="button"
                    className="weather-test-chip"
                    onClick={() => setAppDrawerSubView("gallery")}
                    style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
                  >
                    <span className="material-symbols-rounded" style={{ fontSize: 16 }}>
                      add
                    </span>
                    Widget
                  </button>
                </div>
              </>
            )}
          </BottomSheet>
        );
      })()}
      <SlideBottomSheet
        mode={bottomSheetMode}
        onClose={() => setBottomSheetMode(null)}
        slide={slides[currentSlideIndex] || slides[0]}
        slides={slides}
        currentIndex={currentSlideIndex}
        intervalSeconds={intervalSeconds}
        onUpdateSlide={(patch) => {
          const nextSlides = slides.map((s, i) =>
            i === currentSlideIndex ? { ...s, ...patch } : s
          );
          savePresentation({ ...presentation, slides: nextSlides });
        }}
        onCreateTemplate={(tplId) => {
          handleCreateSlideWithTemplate(tplId);
          setBottomSheetMode(null);
        }}
        onSelectSlide={(idx) => {
          setCurrentSlideIndex(idx);
          setBottomSheetMode(null);
        }}
        onReorderSlides={(fromIdx, toIdx) => {
          if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= slides.length || toIdx >= slides.length) return;
          const nextSlides = [...slides];
          const [moved] = nextSlides.splice(fromIdx, 1);
          nextSlides.splice(toIdx, 0, moved);
          savePresentation({ ...presentation, slides: nextSlides });
          if (currentSlideIndex === fromIdx) {
            setCurrentSlideIndex(toIdx);
          } else if (fromIdx < currentSlideIndex && currentSlideIndex <= toIdx) {
            setCurrentSlideIndex(currentSlideIndex - 1);
          } else if (toIdx <= currentSlideIndex && currentSlideIndex < fromIdx) {
            setCurrentSlideIndex(currentSlideIndex + 1);
          }
        }}
        onToggleHideSlide={(idx) => {
          const nextSlides = slides.map((s, i) =>
            i === idx ? { ...s, hidden: !s.hidden } : s
          );
          savePresentation({ ...presentation, slides: nextSlides });
        }}
      />
    </div>
  );
}

export default App;
