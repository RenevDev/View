import { TeamSidebar, TeamContent } from "./TeamApp";
import { precacheSlideImages } from "./templates/imageCache";
import { createEmptyMember, loadTeamMembers, saveTeamMembers } from "./templates/teamStore";
import { useState, useEffect, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import BootSplash from "./BootSplash";
import { SlideBottomSheet } from "./SlideBottomSheet";
import { EditorAuthGate } from "./EditorAuthGate";
import { QrLandingPage } from "./QrLandingPage";
import { DocsPage } from "./DocsPage";
import { GoogleSlidesEditor } from "./GoogleSlidesEditor";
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
  loadDisplaySchedule,
  saveDisplaySchedule,
} from "./Settings";
import {
  APP_VERSION,
  isTauriEnv,
  getOfflineState,
  checkForOnlineUpdate,
  downloadOfflineBundle,
} from "./offline";
import settingsAppLogo from "./assets/settings-app-logo.svg";
import installersAppLogo from "./assets/installers-app-logo.svg";
import themeAppLogo from "./assets/theme-app-logo.svg";
import slidesAppLogo from "./assets/slides-app-logo.svg";
import sidebarAppLogo from "./assets/sidebar-app-logo.svg";
import teamAppLogo from "./assets/team-app-logo.svg";
import weatherAppLogo from "./assets/weather-app-logo.svg";
import {
  SlidesEditorSidebar,
  SlidesEditorContent,
  EditorRightToolbar,
  SlideEditorBottomBar,
  WATCH_COLOR_PRESETS,
  WATCH_ACCENT_PRESETS,
  WatchColorRow,
} from "./SlideEditor";
import {
  DEFAULT_PRESENTATION,
  parseWWContent,
  SlidePlayer,
  SlideProgressBox,
  SlideSplitImageBox,
  SlideView,
  SidebarQrBox,
  SidebarClockBox,
  SidebarWeatherBox,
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
    if (clean === "/aanwezig") return { page: "team-app" };
    if (clean === "/sidebar") return { page: "sidebar-app" };
    if (clean === "/weer") return { page: "weather-app" };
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
    else if (activePage === "team-app") targetPath = "/aanwezig";
    else if (activePage === "sidebar-app") targetPath = "/sidebar";
    else if (activePage === "weather-app") targetPath = "/weer";
    else if (activePage === "installers-app") targetPath = "/install";
    else if (activePage === "settings") {
      targetPath = activeSettingsTab ? `/instellingen/${activeSettingsTab}` : "/instellingen";
    }
    if (window.location.pathname !== targetPath) {
      window.history.replaceState(null, "", targetPath + window.location.search + window.location.hash);
    }
  }, [activePage, activeSettingsTab]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onPopState = () => {
      const r = parseRouteFromPath(window.location.pathname);
      if (r.page) setActivePage(r.page);
      else setActivePage("home");
      if (r.settingsTab) setActiveSettingsTab(r.settingsTab);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);
  const [teamMembers, setTeamMembers] = useState(() => loadTeamMembers());
  const [selectedTeamMemberId, setSelectedTeamMemberId] = useState(() => loadTeamMembers()[0]?.id || null);
  const [teamEditOpen, setTeamEditOpen] = useState(false);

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

  const [rightSidebarEnabled, setRightSidebarEnabled] = useState(() => {
    try {
      return localStorage.getItem("wachtwijs_right_sidebar") === "true";
    } catch {
      return false;
    }
  });

  const [sidebarOnRight, setSidebarOnRight] = useState(() => {
    try {
      const saved = localStorage.getItem("wachtwijs_sidebar_on_right");
      return saved === null ? true : saved === "true";
    } catch {
      return true;
    }
  });

  const [sidebarQrOnTop, setSidebarQrOnTop] = useState(() => {
    try {
      return localStorage.getItem("wachtwijs_sidebar_qr_top") === "true";
    } catch {
      return false;
    }
  });

  const [sidebarSlide, setSidebarSlide] = useState(() => {
    try {
      const raw = localStorage.getItem("wachtwijs_sidebar_slide");
      return raw ? JSON.parse(raw) : { template: "none" };
    } catch {
      return { template: "none" };
    }
  });

  function updateSidebarSlide(patch) {
    setSidebarSlide((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem("wachtwijs_sidebar_slide", JSON.stringify(next));
      } catch { }
      return next;
    });
  }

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

  const [disableSlideTimer, setDisableSlideTimer] = useState(() => {
    try {
      return localStorage.getItem("wachtwijs_disable_slide_timer") === "true";
    } catch {
      return false;
    }
  });

  const topIdleTimerRef = useRef(null);
  const topToolbarVisibleRef = useRef(false);
  const leftIdleTimerRef = useRef(null);
  const leftToolbarVisibleRef = useRef(false);

  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!hasUnsavedChanges) return;
    function onBeforeUnload(e) {
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [hasUnsavedChanges]);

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

  function handleToggleRightSidebar() {
    setRightSidebarEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("wachtwijs_right_sidebar", String(next));
      } catch { }
      return next;
    });
  }

  function handleToggleSidebarOnRight() {
    setSidebarOnRight((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("wachtwijs_sidebar_on_right", String(next));
      } catch { }
      return next;
    });
  }

  function handleToggleSidebarQrOnTop() {
    setSidebarQrOnTop((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("wachtwijs_sidebar_qr_top", String(next));
      } catch { }
      return next;
    });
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
      rightSidebarEnabled,
      sidebarOnRight,
      sidebarQrOnTop,
      sidebarSlide,
      weatherCity,
      weatherCountry,
      weatherFahrenheit,
      weatherLightning,
      themeColors,
      teamMembers,
      perfSettings,
      displaySchedule,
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
    if (typeof s.rightSidebarEnabled === "boolean") {
      setRightSidebarEnabled(s.rightSidebarEnabled);
      try { localStorage.setItem("wachtwijs_right_sidebar", String(s.rightSidebarEnabled)); } catch { }
    }
    if (typeof s.sidebarOnRight === "boolean") {
      setSidebarOnRight(s.sidebarOnRight);
      try { localStorage.setItem("wachtwijs_sidebar_on_right", String(s.sidebarOnRight)); } catch { }
    }
    if (typeof s.sidebarQrOnTop === "boolean") {
      setSidebarQrOnTop(s.sidebarQrOnTop);
      try { localStorage.setItem("wachtwijs_sidebar_qr_top", String(s.sidebarQrOnTop)); } catch { }
    }
    if (s.sidebarSlide && typeof s.sidebarSlide === "object") {
      setSidebarSlide(s.sidebarSlide);
      try { localStorage.setItem("wachtwijs_sidebar_slide", JSON.stringify(s.sidebarSlide)); } catch { }
    }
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
    if (Array.isArray(s.teamMembers)) {
      setTeamMembers(s.teamMembers);
      saveTeamMembers(s.teamMembers);
    }
    if (s.perfSettings && typeof s.perfSettings === "object") {
      setPerfSettings((prev) => {
        const next = { ...prev, ...s.perfSettings };
        savePerfSettings(next);
        return next;
      });
    }
    if (s.displaySchedule && typeof s.displaySchedule === "object") {
      setDisplaySchedule((prev) => {
        const next = { ...prev, ...s.displaySchedule };
        saveDisplaySchedule(next);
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
      teamMembers,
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
        templateId === "weather-detail"
          ? ""
          : templateId === "title"
            ? "<groet>"
            : "Nieuwe dia",
      subtitle: templateId === "title" ? "Welkom bij WachtWijs" : "",
      titleAlign: "bottom-left",
      body:
        templateId === "text"
          ? "Voeg hier de tekst voor deze dia toe."
          : "",
      bullets: [],
      image: "",
      showImage: false,
      imageFit: "contain",
      imageRotation: 0,
      caption: "",
      imagePosition: "right",
      location: templateId === "weather-detail" ? "Amsterdam" : "",
      country: templateId === "weather-detail" ? "Nederland" : "",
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

      const isInSidebar = Boolean(
        e.target.closest?.(".settings-sidebar, .editor-sidebar")
      );
      if (isInSidebar && !leftToolbarVisibleRef.current && e.clientX > 8) {
        hideLeftToolbar();
      } else {
        const leftThreshold = leftToolbarVisibleRef.current
          ? LEFT_KEEP_OPEN_PX
          : isInSidebar
            ? 8
            : LEFT_OPEN_EDGE_PX;
        if (e.clientX <= leftThreshold) {
          showLeftToolbarWithTimer();
        } else {
          hideLeftToolbar();
        }
      }
    }

    function handleMouseLeave(e) {
      // Als de muis tegen de uiterste bovenrand of linkerrand van het borderless
      // Windows-venster zit, vangt Windows de resize-rand op en vuurt mouseleave.
      if (typeof e.clientY === "number" && e.clientY <= TOP_OPEN_EDGE_PX) {
        showTopToolbarWithTimer();
      } else {
        hideTopToolbar();
      }

      if (typeof e.clientX === "number" && e.clientX <= LEFT_OPEN_EDGE_PX) {
        showLeftToolbarWithTimer();
      } else {
        hideLeftToolbar();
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
    if (!window.__TAURI__) {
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
    if (!window.__TAURI__) {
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
    if (!window.__TAURI__) {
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
    if (!window.__TAURI__) {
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

  function handleSlidesApp() {
    setActivePage("home");
    setInlineEditMode((prev) => !prev);
  }

  function handleSidebarApp() {
    setActivePage((prev) => (prev === "sidebar-app" ? "home" : "sidebar-app"));
  }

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
    if (
      e.target.closest(
        ".content-box, .slide-image-box, .right-sidebar-box, .right-sidebar-qr-box, .editor-url-box, .toolbar, .settings-sidebar, .editor-sidebar, .editor-right-toolbar, .slide-progress-box, button, input, textarea, a"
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
  const touchSwipeRef = useRef(null);
  const [installBusy, setInstallBusy] = useState(false);
  const [installLoaderExiting, setInstallLoaderExiting] = useState(false);
  const [perfSettings, setPerfSettings] = useState(() => loadPerfSettings());
  const [displaySchedule, setDisplaySchedule] = useState(() => loadDisplaySchedule());
  const [displaySleeping, setDisplaySleeping] = useState(false);

  function handleChangeDisplaySchedule(patch) {
    setDisplaySchedule((prev) => {
      const next = { ...prev, ...patch };
      saveDisplaySchedule(next);
      return next;
    });
  }

  useEffect(() => {
    if (!displaySchedule?.enabled) {
      if (displaySleeping) {
        setDisplaySleeping(false);
        if (isTauriEnv()) invoke("set_display_power", { on: true }).catch(() => { });
      }
      return;
    }
    function evaluateSchedule() {
      const now = new Date();
      const jsDay = now.getDay();
      const dayNum = jsDay === 0 ? 7 : jsDay;
      const hh = String(now.getHours()).padStart(2, "0");
      const mm = String(now.getMinutes()).padStart(2, "0");
      const cur = `${hh}:${mm}`;
      const onT = displaySchedule.onTime || "08:00";
      const offT = displaySchedule.offTime || "18:00";
      const activeDay = (displaySchedule.days || []).includes(dayNum);
      const inWindow = onT <= offT ? cur >= onT && cur < offT : cur >= onT || cur < offT;
      const shouldBeOn = activeDay && inWindow;
      setDisplaySleeping(!shouldBeOn);
      if (isTauriEnv()) {
        invoke("set_display_power", { on: shouldBeOn }).catch(() => { });
      }
    }
    evaluateSchedule();
    const id = setInterval(evaluateSchedule, 30000);
    return () => clearInterval(id);
  }, [displaySchedule, displaySleeping]);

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
  const [autoUpdating, setAutoUpdating] = useState(false);
  const [autoUpdateStatus, setAutoUpdateStatus] = useState("");
  const [autoUpdateFading, setAutoUpdateFading] = useState(false);
  const editorHost = isEditorHost();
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

  const [appMode, setAppModeState] = useState(() =>
    directPlayerToken || isPlayerHost ? "player" : "full"
  );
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
  const [editorUser, setEditorUser] = useState(null);
  const [needsSetup, setNeedsSetup] = useState(null);
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authPasswordConfirm, setAuthPasswordConfirm] = useState("");
  const [authError, setAuthError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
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

  // Pre-cache video/YouTube/Vimeo slides in Tauri
  useEffect(() => {
    const invokeFn = typeof window !== "undefined" ? window.__TAURI__?.core?.invoke : null;
    if (!invokeFn) return;
    const list = presentation?.slides || [];
    for (const s of list) {
      if (s?.template === "video" || s?.template === "youtube" || s?.template === "vimeo") {
        const u = (s.videoUrl || s.link || "").trim();
        if (u) {
          invokeFn("ensure_local_video", { url: u }).catch(() => { });
        }
      }
    }
  }, [presentation]);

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
  // Editor: sessie & presentatie ophalen
  useEffect(() => {
    if (!editorHost || !editorToken) {
      setEditorUser(null);
      setEditorScreenReady(false);
      return;
    }
    let cancelled = false;
    async function loadEditor() {
      try {
        const me = await apiFetch("/api/auth/me", {
          headers: { authorization: `Bearer ${editorToken}` },
        });
        if (cancelled) return;
        setEditorUser(me.user);
        try {
          const res = await apiFetch("/api/editor/presentation", {
            headers: { authorization: `Bearer ${editorToken}` },
          });
          if (cancelled) return;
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
          }
        } catch {
          savePresentation(DEFAULT_PRESENTATION);
        }
        if (!cancelled) {
          setCurrentSlideIndex(0);
          setHasUnsavedChanges(false);
          setEditorScreenReady(true);
          apiFetch("/api/update/status", {
            headers: { authorization: `Bearer ${editorToken}` },
          })
            .then((u) => {
              if (!cancelled) setUpdateInfo(u);
            })
            .catch(() => {});
        }
      } catch {
        if (!cancelled) {
          setEditorToken("");
          setEditorTokenState("");
          setEditorUser(null);
          setEditorScreenReady(false);
        }
      }
    }
    loadEditor();
    return () => {
      cancelled = true;
    };
  }, [editorHost, editorToken]);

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
    if (!isOnline || needsWebInstall) return;
    let cancelled = false;
    async function check() {
      const res = await checkForOnlineUpdate();
      if (!cancelled && res.ok) {
        setUpdateAvailable(Boolean(res.hasUpdate));
        if (res.hasUpdate && !isTauriEnv()) {
          try {
            setAutoUpdating(true);
            setAutoUpdateFading(false);
            setAutoUpdateStatus("Update gevonden, downloaden...");
            await downloadOfflineBundle((msg) => setAutoUpdateStatus(msg));
            setAutoUpdateStatus("Update geÃ¯nstalleerd, opnieuw starten...");
            setAutoUpdateFading(true);
            await new Promise((resolve) => setTimeout(resolve, 700));
            window.location.reload();
          } catch {
            setAutoUpdating(false);
            setAutoUpdateFading(false);
          }
        }
      }
    }
    check();
    const id = setInterval(check, 30 * 60 * 1000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [isOnline, needsWebInstall]);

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
        ? { email: authEmail, password: authPassword, githubOwner, githubRepo, githubToken }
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
      window.location.pathname === "/qr" ||
      window.location.pathname.startsWith("/qr/"));
  if (isQrHost) {
    return <QrLandingPage fontMode={fontMode} />;
  }

  if (editorHost && !editorUser) {
    return (
      <EditorAuthGate
        fontMode={fontMode}
        needsSetup={needsSetup}
        authEmail={authEmail}
        setAuthEmail={setAuthEmail}
        authPassword={authPassword}
        setAuthPassword={setAuthPassword}
        authPasswordConfirm={authPasswordConfirm}
        setAuthPasswordConfirm={setAuthPasswordConfirm}
        githubOwner={githubOwner}
        setGithubOwner={setGithubOwner}
        githubRepo={githubRepo}
        setGithubRepo={setGithubRepo}
        githubToken={githubToken}
        setGithubToken={setGithubToken}
        authError={authError}
        authBusy={authBusy}
        onSubmit={handleEditorAuthSubmit}
      />
    );
  }

  const isPlayerOnly = !editorHost;

  return (
    <div
      className="screen"
      data-font={fontMode}
      data-reduce-animations={perfSettings.reduceAnimations ? "true" : "false"}
      data-low-effects={perfSettings.lowEffects ? "true" : "false"}
      data-beta-ui={betaUi && activePage === "home" && inlineEditMode ? "true" : "false"}
      data-slide-locked="false"
      style={{ ...screenThemeStyle, "--beta-scale": betaScale }}
      onMouseDown={handleScreenMouseDown}
      onTouchStart={(e) => {
        if (activePage !== "home" || bottomSheetMode || e.touches.length !== 1) return;
        touchSwipeRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }}
      onTouchEnd={(e) => {
        const start = touchSwipeRef.current;
        touchSwipeRef.current = null;
        if (!start || activePage !== "home" || bottomSheetMode || e.changedTouches.length !== 1) return;
        const dx = e.changedTouches[0].clientX - start.x;
        const dy = e.changedTouches[0].clientY - start.y;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) {
          const activeList = !inlineEditMode && slides.some((s) => !s.hidden) ? slides.filter((s) => !s.hidden) : slides;
          const count = activeList.length;
          if (count > 1) {
            if (dx < 0) {
              setCurrentSlideIndex((prev) => (prev + 1) % count);
            } else {
              setCurrentSlideIndex((prev) => (prev - 1 + count) % count);
            }
          }
        }
      }}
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
            updateAvailable ? "Update beschikbaar" : "",
          ].filter(Boolean)}
        />
      )}
      {!isPlayerOnly && !installHost && (
        <header className={`toolbar top-toolbar ${editorHost || topToolbarVisible ? "visible" : ""}`}>
          <input
            ref={wwImportInputRef}
            type="file"
            accept=".ww,.json,application/json"
            style={{ display: "none" }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = (ev) => {
                handleLoadWWFile(String(ev.target?.result || ""), file.name);
              };
              reader.readAsText(file);
              e.target.value = "";
            }}
          />
          {editorHost ? (
            <>
              <div className="toolbar-status-group" />
              <div className="toolbar-group">
                {updateInfo?.configured && updateInfo?.updateAvailable && (
                  <button
                    type="button"
                    className="toolbar-btn"
                    disabled={updateBusy}
                    title={`Update beschikbaar (${updateInfo.aheadBy} commits achter)`}
                    aria-label="Nu updaten"
                    onClick={async () => {
                      if (updateBusy) return;
                      setUpdateBusy(true);
                      setCloudStatus("Update starten...");
                      try {
                        const res = await apiFetch("/api/update/sync", {
                          method: "POST",
                          headers: { authorization: `Bearer ${editorToken}` },
                        });
                        setCloudStatus(res.message || "Update gestart!");
                        setUpdateInfo((prev) => (prev ? { ...prev, updateAvailable: false } : prev));
                      } catch (err) {
                        setCloudStatus(err?.message || "Updaten mislukt");
                      } finally {
                        setUpdateBusy(false);
                      }
                    }}
                    style={{
                      width: "auto",
                      padding: "0 12px",
                      gap: 6,
                      fontWeight: 600,
                      fontSize: 13,
                      background: "#38bdf8",
                      color: "#0f172a",
                    }}
                  >
                    <span className="material-symbols-rounded" aria-hidden="true">
                      system_update_alt
                    </span>
                    <span>{updateBusy ? "Updaten..." : "Nu updaten"}</span>
                  </button>
                )}
                <button
                  type="button"
                  className="toolbar-btn"
                  disabled={isSaving}
                  title={isSaving ? "Bezig met opslaan..." : hasUnsavedChanges ? "Wijzigingen opslaan (Ctrl+S)" : "Opgeslagen in de cloud"}
                  aria-label="Opslaan"
                  onClick={() => void handlePublishToScreen()}
                  style={{
                    width: "auto",
                    padding: "0 14px",
                    gap: 6,
                    fontWeight: 600,
                    fontSize: 13,
                    background: hasUnsavedChanges ? "#ffffff" : undefined,
                    color: hasUnsavedChanges ? "#111111" : undefined,
                    opacity: isSaving ? 0.7 : 1,
                  }}
                >
                  <span className="material-symbols-rounded" aria-hidden="true">
                    {isSaving ? "sync" : hasUnsavedChanges ? "save" : "cloud_done"}
                  </span>
                  <span>{isSaving ? "Opslaan..." : hasUnsavedChanges ? "Opslaan" : "Opgeslagen"}</span>
                </button>

                <button
                  type="button"
                  className="toolbar-btn"
                  title=".ww importeren"
                  aria-label=".ww importeren"
                  onClick={() => wwImportInputRef.current?.click()}
                >
                  <span className="material-symbols-rounded" aria-hidden="true">
                    upload_file
                  </span>
                </button>
                <button
                  type="button"
                  className="toolbar-btn"
                  title=".ww exporteren"
                  aria-label=".ww exporteren"
                  onClick={handleExportWW}
                >
                  <span className="material-symbols-rounded" aria-hidden="true">
                    download
                  </span>
                </button>
              </div>
            </>
          ) : (
            <>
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
                {updateAvailable && (
                  <button
                    type="button"
                    className="toolbar-btn toolbar-circle-update"
                    title="Update beschikbaar"
                    aria-label="Update beschikbaar"
                    onClick={() => {
                      setActiveSettingsTab("updates");
                      setActivePage("settings");
                    }}
                  >
                    <span className="material-symbols-rounded" aria-hidden="true">
                      update
                    </span>
                  </button>
                )}
              </div>
              <div className="toolbar-group">
                {inlineEditMode && (
                  <>
                    <button
                      type="button"
                      className="toolbar-btn"
                      title=".ww importeren"
                      aria-label=".ww importeren"
                      onClick={() => wwImportInputRef.current?.click()}
                    >
                      <span className="material-symbols-rounded" aria-hidden="true">
                        upload_file
                      </span>
                    </button>
                    <button
                      type="button"
                      className="toolbar-btn"
                      title=".ww exporteren"
                      aria-label=".ww exporteren"
                      onClick={handleExportWW}
                    >
                      <span className="material-symbols-rounded" aria-hidden="true">
                        download
                      </span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  className="toolbar-btn"
                  title="Volledig scherm"
                  onClick={handleFullscreen}
                >
                  <span className="material-symbols-rounded" aria-hidden="true">
                    fullscreen
                  </span>
                </button>

                {Boolean(window.__TAURI__) && (
                  <>
                    <button
                      type="button"
                      className="toolbar-btn"
                      title="Minimaliseren"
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
                      onClick={handleClose}
                    >
                      <span className="material-symbols-rounded" aria-hidden="true">
                        close
                      </span>
                    </button>
                  </>
                )}
              </div>
            </>
          )}
        </header>
      )}

      <div className="workspace-row">
        {!isPlayerOnly && !installHost && (
          <aside className={`toolbar left-toolbar ${leftToolbarVisible ? "visible" : ""}`}>
            <div className="toolbar-group app-dock-group">
              <div className={`app-dock-item ${activePage === "slides-editor" ? "is-open" : ""}`}>
                <button
                  type="button"
                  className="toolbar-btn settings-logo-btn"
                  title="Dia's"
                  onClick={handleSlidesApp}
                >
                  <img
                    src={slidesAppLogo}
                    alt="Dia's"
                    className="settings-logo-img"
                  />
                </button>
                <span className="app-open-indicator" aria-hidden="true" />
              </div>

              <div className={`app-dock-item ${activePage === "sidebar-app" ? "is-open" : ""}`}>
                <button
                  type="button"
                  className="toolbar-btn settings-logo-btn"
                  title="Sidebar"
                  onClick={handleSidebarApp}
                >
                  <img
                    src={sidebarAppLogo}
                    alt="Sidebar"
                    className="settings-logo-img"
                  />
                </button>
                <span className="app-open-indicator" aria-hidden="true" />
              </div>

              <div className={`app-dock-item ${activePage === "settings" ? "is-open" : ""}`}>
                <button
                  type="button"
                  className="toolbar-btn settings-logo-btn"
                  title="Instellingen"
                  onClick={handleSettings}
                >
                  <img
                    src={settingsAppLogo}
                    alt="Instellingen"
                    className="settings-logo-img"
                  />
                </button>
                <span className="app-open-indicator" aria-hidden="true" />
              </div>

              {editorHost && (
                <div className={`app-dock-item ${activePage === "devices-app" ? "is-open" : ""}`}>
                  <button
                    type="button"
                    className="toolbar-btn settings-logo-btn"
                    title="Player"
                    aria-label="Player"
                    onClick={() => setActivePage((prev) => (prev === "devices-app" ? "home" : "devices-app"))}
                  >
                    <img
                      src={devicesAppLogo}
                      alt="Player"
                      className="settings-logo-img"
                    />
                  </button>
                  <span className="app-open-indicator" aria-hidden="true" />
                </div>
              )}

              <div className={`app-dock-item ${activePage === "team-app" ? "is-open" : ""}`}>
                <button
                  type="button"
                  className="toolbar-btn settings-logo-btn"
                  title="Vandaag aanwezig"
                  aria-label="Vandaag aanwezig"
                  onClick={() => setActivePage((prev) => (prev === "team-app" ? "home" : "team-app"))}
                >
                  <img
                    src={teamAppLogo}
                    alt="Vandaag aanwezig"
                    className="settings-logo-img"
                  />
                </button>
                <span className="app-open-indicator" aria-hidden="true" />
              </div>
            </div>
          </aside>
        )}

        {activePage === "installers-app" && (
          <InstallersSidebar activeOs={activeInstallersOs} onSelectOs={setActiveInstallersOs} />
        )}

        {editorHost && activePage === "devices-app" && (
          <DevicesSidebar
            device={editorDevices.find((d) => d.id === selectedDeviceId) || editorDevices[0] || null}
            activeTab={activeDeviceTab}
            onSelectTab={setActiveDeviceTab}
            pairNameInput={pairNameInput}
            setPairNameInput={setPairNameInput}
            pairCodeInput={pairCodeInput}
            setPairCodeInput={setPairCodeInput}
            onPairScreen={handlePairScreen}
          />
        )}

        {activePage === "team-app" && (
          <TeamSidebar
            members={teamMembers}
            selectedId={selectedTeamMemberId}
            onSelect={(id) => {
              setSelectedTeamMemberId(id);
              setTeamEditOpen(false);
            }}
            onAdd={() => {
              const m = createEmptyMember();
              const next = [...teamMembers, m];
              setTeamMembers(next);
              saveTeamMembers(next);
              setSelectedTeamMemberId(m.id);
              setTeamEditOpen(true);
            }}
          />
        )}

        {activePage === "settings" && (
          <SettingsSidebar
            activeTab={activeSettingsTab}
            onSelectTab={setActiveSettingsTab}
          />
        )}

        {activePage === "slides-editor" && (
          <GoogleSlidesEditor
            presentation={presentation}
            activeItem={activeEditorItem}
            onSelectItem={(item) => {
              setShowEditorPreview(false);
              setActiveEditorItem(item);
            }}
            onUpdatePresentation={savePresentation}
            onCreateSlideWithTemplate={handleCreateSlideWithTemplate}
            onDuplicateSlide={handleDuplicateActiveSlide}
            onDeleteSlide={handleDeleteActiveSlide}
            onOpenWWFile={handleLoadWWFile}
            onSaveWWFile={handleExportWW}
            onNewPresentation={handleNewPresentation}
            onResetPresentation={handleResetPresentation}
            onStartSlideshow={() => {
              if (typeof activeEditorItem === "number") {
                setCurrentSlideIndex(activeEditorItem);
              }
              setActivePage("home");
            }}
            slidesAppLogo={slidesAppLogo}
          />
        )}

        <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0, minHeight: 0, gap: 10 }}>
          <div className="beta-canvas-frame" style={{ display: "flex", flex: 1, minWidth: 0, minHeight: 0 }}>
            <div className="beta-canvas-inner">
              {activePage !== "slides-editor" && (
                <div className="main-column">
                  <div className="content-row">
                    <main className="content-box">
                      {editorHost && activePage === "devices-app" && (
                        <DevicesContent
                          device={editorDevices.find((d) => d.id === selectedDeviceId) || editorDevices[0] || null}
                          activeTab={activeDeviceTab}
                          onUnpairDevice={async (devId) => {
                            if (!editorToken) return;
                            await apiFetch(`/api/editor/devices/${devId}`, {
                              method: "DELETE",
                              headers: { authorization: `Bearer ${editorToken}` },
                            });
                            const next = editorDevices.filter((d) => d.id !== devId);
                            setEditorDevices(next);
                            if (selectedDeviceId === devId) {
                              setSelectedDeviceId(next[0]?.id || "");
                            }
                          }}
                          onRefreshDevices={async () => {
                            if (!editorToken) return;
                            const devs = await apiFetch("/api/editor/devices", {
                              headers: { authorization: `Bearer ${editorToken}` },
                            });
                            setEditorDevices(devs.devices || []);
                          }}
                          onForceReload={() => {
                            savePresentation({ ...presentation, forceReloadAt: Date.now() });
                          }}
                          editorToken={editorToken}
                          apiFetch={apiFetch}
                        />
                      )}

                      {activePage === "settings" && (
                        <SettingsContent
                          activeTab={activeSettingsTab}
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
                          displaySchedule={displaySchedule}
                          onChangeDisplaySchedule={handleChangeDisplaySchedule}
                          intervalSeconds={intervalSeconds}
                          onChangeIntervalSeconds={handleChangeInterval}
                          disableSlideTimer={disableSlideTimer}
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

                      {activePage === "slides-editor" && (
                        <SlidesEditorContent
                          presentation={presentation}
                          activeItem={activeEditorItem}
                          onUpdatePresentation={savePresentation}
                          onCreateSlideWithTemplate={handleCreateSlideWithTemplate}
                          isPlaying={isPlaying}
                          onTogglePlay={() => setIsPlaying((prev) => !prev)}
                          showPreview={showEditorPreview}
                        />
                      )}

                      {activePage === "sidebar-app" && (
                        <div className="editor-panel">
                          <div className="editor-header">
                            <h2>Sidebar</h2>
                          </div>

                          <div className="m3-settings-list">
                            <div className="m3-section">
                              <span className="m3-section-title">Onderdelen</span>
                              <div className="m3-group">
                                <div className="m3-row">
                                  <div className="m3-row-text">
                                    <span className="m3-row-title">QR-code</span>
                                    <span className="m3-row-subtitle">Staat standaard aan wanneer een dia een link heeft.</span>
                                  </div>
                                  <div className="m3-row-End">
                                    <button type="button" role="switch" aria-checked="true" disabled className="m3-switch checked">
                                      <span className="m3-switch-thumb" />
                                    </button>
                                  </div>
                                </div>

                                <div className="m3-row">
                                  <div className="m3-row-text">
                                    <span className="m3-row-title">Digitale tijd</span>
                                  </div>
                                  <div className="m3-row-End">
                                    <button
                                      type="button"
                                      role="switch"
                                      aria-checked={Boolean(sidebarSlide?.showDigitalClock)}
                                      className={`m3-switch ${sidebarSlide?.showDigitalClock ? "checked" : ""}`}
                                      onClick={() => updateSidebarSlide({ showDigitalClock: !sidebarSlide?.showDigitalClock })}
                                    >
                                      <span className="m3-switch-thumb" />
                                    </button>
                                  </div>
                                </div>

                                <div className="m3-row">
                                  <div className="m3-row-text">
                                    <span className="m3-row-title">Analoge tijd</span>
                                  </div>
                                  <div className="m3-row-End">
                                    <button
                                      type="button"
                                      role="switch"
                                      aria-checked={Boolean(sidebarSlide?.showAnalogClock)}
                                      className={`m3-switch ${sidebarSlide?.showAnalogClock ? "checked" : ""}`}
                                      onClick={() => updateSidebarSlide({ showAnalogClock: !sidebarSlide?.showAnalogClock })}
                                    >
                                      <span className="m3-switch-thumb" />
                                    </button>
                                  </div>
                                </div>

                                <div className="m3-row">
                                  <div className="m3-row-text">
                                    <span className="m3-row-title">Datum</span>
                                    <span className="m3-row-subtitle">Alleen beschikbaar wanneer digitale of analoge tijd aan staat.</span>
                                  </div>
                                  <div className="m3-row-End">
                                    <button
                                      type="button"
                                      role="switch"
                                      disabled={!(sidebarSlide?.showDigitalClock || sidebarSlide?.showAnalogClock)}
                                      aria-checked={Boolean(sidebarSlide?.showDate) && Boolean(sidebarSlide?.showDigitalClock || sidebarSlide?.showAnalogClock)}
                                      className={`m3-switch ${sidebarSlide?.showDate && (sidebarSlide?.showDigitalClock || sidebarSlide?.showAnalogClock) ? "checked" : ""}`}
                                      onClick={() => updateSidebarSlide({ showDate: !sidebarSlide?.showDate })}
                                    >
                                      <span className="m3-switch-thumb" />
                                    </button>
                                  </div>
                                </div>

                                <div className="m3-row">
                                  <div className="m3-row-text">
                                    <span className="m3-row-title">Weer</span>
                                    <span className="m3-row-subtitle">Toont de huidige temperatuur en weersomschrijving.</span>
                                  </div>
                                  <div className="m3-row-End">
                                    <button
                                      type="button"
                                      role="switch"
                                      aria-checked={Boolean(sidebarSlide?.showWeather)}
                                      className={`m3-switch ${sidebarSlide?.showWeather ? "checked" : ""}`}
                                      onClick={() => updateSidebarSlide({ showWeather: !sidebarSlide?.showWeather })}
                                    >
                                      <span className="m3-switch-thumb" />
                                    </button>
                                  </div>
                                </div>

                                <div className="m3-row">
                                  <div className="m3-row-text">
                                    <span className="m3-row-title">Logo</span>
                                    <span className="m3-row-subtitle">Upload een eigen logo om in de sidebar te tonen.</span>
                                  </div>
                                  <div className="m3-row-End" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                    {sidebarSlide?.logo && (
                                      <img
                                        src={sidebarSlide.logo}
                                        alt="Sidebar logo"
                                        style={{ height: 32, maxWidth: 80, objectFit: "contain", borderRadius: 6 }}
                                      />
                                    )}
                                    <label className="weather-test-chip" style={{ cursor: "pointer", margin: 0 }}>
                                      {sidebarSlide?.logo ? "Wijzigen" : "Uploaden"}
                                      <input
                                        type="file"
                                        accept="image/*"
                                        style={{ display: "none" }}
                                        onChange={(e) => {
                                          const file = e.target.files?.[0];
                                          e.target.value = "";
                                          if (!file) return;
                                          const reader = new FileReader();
                                          reader.onload = () => {
                                            const raw = typeof reader.result === "string" ? reader.result : "";
                                            if (!raw) return;
                                            if (file.type === "image/svg+xml" || file.size <= 250 * 1024) {
                                              updateSidebarSlide({ logo: raw });
                                              return;
                                            }
                                            const img = new Image();
                                            img.onload = () => {
                                              const maxSide = 800;
                                              const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
                                              const w = Math.max(1, Math.round(img.width * scale));
                                              const h = Math.max(1, Math.round(img.height * scale));
                                              const canvas = document.createElement("canvas");
                                              canvas.width = w;
                                              canvas.height = h;
                                              const ctx = canvas.getContext("2d");
                                              if (!ctx) return updateSidebarSlide({ logo: raw });
                                              ctx.imageSmoothingEnabled = true;
                                              ctx.imageSmoothingQuality = "high";
                                              ctx.drawImage(img, 0, 0, w, h);
                                              try {
                                                updateSidebarSlide({ logo: canvas.toDataURL("image/png") });
                                              } catch {
                                                updateSidebarSlide({ logo: raw });
                                              }
                                            };
                                            img.onerror = () => updateSidebarSlide({ logo: raw });
                                            img.src = raw;
                                          };
                                          reader.readAsDataURL(file);
                                        }}
                                      />
                                    </label>
                                    {sidebarSlide?.logo && (
                                      <button
                                        type="button"
                                        className="weather-test-chip"
                                        onClick={() => updateSidebarSlide({ logo: "" })}
                                      >
                                        Verwijderen
                                      </button>
                                    )}
                                  </div>
                                </div>

                                {sidebarSlide?.logo && (
                                  <div className="m3-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
                                    <span className="m3-row-title">Logo weergave</span>
                                    <div className="weather-test-chips">
                                      {[
                                        { id: "contain", label: "Passend" },
                                        { id: "cover", label: "Vullend" },
                                        { id: "bare", label: "Zonder kader" },
                                      ].map((opt) => (
                                        <button
                                          key={opt.id}
                                          type="button"
                                          className={`weather-test-chip ${(sidebarSlide?.logoFit || "contain") === opt.id ? "active" : ""}`}
                                          onClick={() => updateSidebarSlide({ logoFit: opt.id })}
                                        >
                                          {opt.label}
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="m3-section">
                              <span className="m3-section-title">Weergave</span>
                              <div className="m3-group">
                                <div className="m3-row">
                                  <div className="m3-row-text">
                                    <span className="m3-row-title">Sidebar plaatsing</span>
                                    <div className="weather-test-chips">
                                      {[
                                        { id: false, label: "Links" },
                                        { id: true, label: "Rechts" },
                                      ].map((opt) => (
                                        <button
                                          key={String(opt.id)}
                                          type="button"
                                          className={`weather-test-chip ${Boolean(sidebarOnRight) === opt.id ? "active" : ""}`}
                                          onClick={() => {
                                            setSidebarOnRight(opt.id);
                                            try { localStorage.setItem("wachtwijs_sidebar_right", String(opt.id)); } catch { }
                                          }}
                                        >
                                          {opt.label}
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                </div>

                                <div
                                  className="m3-row m3-row-interactive"
                                  onClick={handleToggleRightSidebar}
                                  role="switch"
                                  aria-checked={rightSidebarEnabled}
                                  tabIndex={0}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter" || e.key === " ") {
                                      e.preventDefault();
                                      handleToggleRightSidebar();
                                    }
                                  }}
                                >
                                  <div className="m3-row-text">
                                    <span className="m3-row-title">
                                      Sidebar altijd weergeven
                                    </span>
                                  </div>
                                  <div className="m3-row-End">
                                    <button
                                      type="button"
                                      className={`m3-switch ${rightSidebarEnabled ? "checked" : ""}`}
                                      aria-label="Sidebar inschakelen"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleToggleRightSidebar();
                                      }}
                                    >
                                      <span className="m3-switch-thumb">
                                        <span
                                          className="material-symbols-rounded"
                                          aria-hidden="true"
                                        >
                                          {rightSidebarEnabled ? "check" : "close"}
                                        </span>
                                      </span>
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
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

                      {editorHost && activePage === "devices-app" && (
                        <DevicesSidebar
                          device={editorDevices.find((d) => d.id === selectedDeviceId) || editorDevices[0] || null}
                          activeTab={activeDeviceTab}
                          onSelectTab={setActiveDeviceTab}
                          pairNameInput={pairNameInput}
                          setPairNameInput={setPairNameInput}
                          pairCodeInput={pairCodeInput}
                          setPairCodeInput={setPairCodeInput}
                          onPairScreen={handlePairScreen}
                        />
                      )}

                      {activePage === "team-app" && (
                        <TeamContent
                          member={teamMembers.find((m) => m.id === selectedTeamMemberId) || teamMembers[0] || null}
                          onUpdateMember={(id, patch) => {
                            const next = teamMembers.map((m) => (m.id === id ? { ...m, ...patch } : m));
                            setTeamMembers(next);
                            saveTeamMembers(next);
                          }}
                          onDeleteMember={(id) => {
                            const next = teamMembers.filter((m) => m.id !== id);
                            setTeamMembers(next);
                            saveTeamMembers(next);
                            setTeamEditOpen(false);
                            if (selectedTeamMemberId === id) {
                              setSelectedTeamMemberId(next[0]?.id || null);
                            }
                          }}
                          isEditing={teamEditOpen}
                          onOpenEdit={() => setTeamEditOpen(true)}
                          onCloseEdit={() => setTeamEditOpen(false)}
                        />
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

                      {activePage === "installers-app" && (
                        <InstallersContent activeOs={activeInstallersOs} />
                      )}

                      {activePage === "home" && (
                        <SlidePlayer
                          teamMembers={teamMembers}
                          presentation={
                            !inlineEditMode && slides.some((s) => !s.hidden)
                              ? { ...presentation, slides: slides.filter((s) => !s.hidden) }
                              : presentation
                          }
                          currentIndex={currentSlideIndex}
                          onLoadWWFile={handleLoadWWFile}
                          reduceAnimations={perfSettings.reduceAnimations}
                          disableTransitions={perfSettings.disableSlideTransitions}
                          editable={inlineEditMode}
                          onUpdateSlide={(changes) => {
                            const nextSlides = (presentation?.slides || []).map((s, i) =>
                              i === currentSlideIndex ? { ...s, ...changes } : s
                            );
                            savePresentation({ ...presentation, slides: nextSlides });
                          }}
                          onVideoEnded={() => {
                            const list = !inlineEditMode && slides.some((s) => !s.hidden) ? slides.filter((s) => !s.hidden) : slides;
                            if (list.length > 1) {
                              setCurrentSlideIndex((prev) => (prev + 1) % list.length);
                            }
                          }}
                        />
                      )}
                    </main>

                    {activePage === "home" && (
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

                    {isEditingSlide && (
                      <SlideSplitImageBox
                        slide={slides[activeEditorItem]}
                        editable={true}
                        onUpdate={handleUpdateActiveSlide}
                      />
                    )}
                  </div>
                </div>
              )}

              {(activePage === "home" || activePage === "slides-editor") && (() => {
                const activeList = !inlineEditMode && slides.some((s) => !s.hidden) ? slides.filter((s) => !s.hidden) : slides;
                const activeIdx = activePage === "slides-editor" && typeof activeEditorItem === "number" ? activeEditorItem : currentSlideIndex;
                const activeSlideForSidebar = activeList[Math.min(activeIdx, Math.max(0, (activeList.length || 1) - 1))];
                const hasQrLink = Boolean((activeSlideForSidebar?.link || "").trim());
                const hasWidget = Boolean(sidebarSlide?.showDigitalClock || sidebarSlide?.showAnalogClock || sidebarSlide?.showWeather || sidebarSlide?.logo);
                if (activeSlideForSidebar?.hideSidebar) return null;
                if (!rightSidebarEnabled && !hasQrLink && !hasWidget) return null;
                return (
                  <aside
                    className={`right-sidebar-column ${sidebarOnRight ? "pos-right" : "pos-left"} qr-top`}
                  >
                    <SidebarQrBox
                      presentation={presentation}
                      currentIndex={activeIdx}
                    />
                    {(sidebarSlide?.showDigitalClock || sidebarSlide?.showAnalogClock) && sidebarSlide?.showWeather ? (
                      <div className="right-sidebar-clock-box" style={{ gap: 10 }}>
                        <SidebarClockBox
                          showDigital={Boolean(sidebarSlide?.showDigitalClock)}
                          showAnalog={Boolean(sidebarSlide?.showAnalogClock)}
                          showDate={Boolean(sidebarSlide?.showDate)}
                          embedded
                        />
                        <div style={{ height: 1, width: "70%", background: "currentColor", opacity: 0.14 }} />
                        <SidebarWeatherBox
                          city={weatherCity}
                          country={weatherCountry}
                          useFahrenheit={weatherFahrenheit}
                          embedded
                        />
                      </div>
                    ) : (
                      <>
                        <SidebarClockBox
                          showDigital={Boolean(sidebarSlide?.showDigitalClock)}
                          showAnalog={Boolean(sidebarSlide?.showAnalogClock)}
                          showDate={Boolean(sidebarSlide?.showDate)}
                        />
                        {sidebarSlide?.showWeather && (
                          <SidebarWeatherBox
                            city={weatherCity}
                            country={weatherCountry}
                            useFahrenheit={weatherFahrenheit}
                          />
                        )}
                      </>
                    )}
                    {!hasQrLink && sidebarSlide?.logo && (() => {
                      const fit = sidebarSlide.logoFit || "contain";
                      if (fit === "bare") {
                        return (
                          <div
                            style={{
                              flex: "0 0 auto",
                              width: "100%",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              padding: "4px 0",
                            }}
                          >
                            <img
                              src={sidebarSlide.logo}
                              alt="Logo"
                              style={{ maxWidth: "100%", maxHeight: 140, width: "auto", height: "auto", objectFit: "contain", display: "block" }}
                            />
                          </div>
                        );
                      }
                      if (fit === "cover") {
                        return (
                          <div
                            className="right-sidebar-box"
                            style={{ flex: "0 0 auto", padding: 0, overflow: "hidden", height: 120 }}
                          >
                            <img
                              src={sidebarSlide.logo}
                              alt="Logo"
                              style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                            />
                          </div>
                        );
                      }
                      return (
                        <div
                          className="right-sidebar-box"
                          style={{
                            flex: "0 0 auto",
                            padding: "12px 16px",
                            overflow: "hidden",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <img
                            src={sidebarSlide.logo}
                            alt="Logo"
                            style={{ maxWidth: "100%", maxHeight: 140, width: "auto", height: "auto", objectFit: "contain", display: "block" }}
                          />
                        </div>
                      );
                    })()}
                  </aside>
                );
              })()}
            </div>
          </div>

          {activePage === "home" && !inlineEditMode && !disableSlideTimer && (
            <SlideProgressBox
              presentation={
                slides.some((s) => !s.hidden)
                  ? { ...presentation, slides: slides.filter((s) => !s.hidden) }
                  : presentation
              }
              currentIndex={currentSlideIndex}
              onSelectIndex={setCurrentSlideIndex}
              isPlaying={
                isPlaying &&
                !showBootSplash &&
                !disableSlideTimer &&
                !(
                  (slides.some((s) => !s.hidden) ? slides.filter((s) => !s.hidden) : slides)[
                    Math.min(
                      currentSlideIndex,
                      Math.max(0, (slides.some((s) => !s.hidden) ? slides.filter((s) => !s.hidden) : slides).length - 1)
                    )
                  ]?.advanceOnVideoEnd
                )
              }
              onTogglePlay={() => setIsPlaying((prev) => !prev)}
              intervalSeconds={intervalSeconds}
            />
          )}

          {activePage === "home" && inlineEditMode && (() => {
            const totalSlides = slides.length;
            const safeIdx = totalSlides > 0 ? Math.min(currentSlideIndex, totalSlides - 1) : 0;
            const curSlide = slides[safeIdx];
            const curDur = Math.max(1, Number(curSlide?.duration) || 8);
            return (
              <div className="inline-edit-bar-row">
                <button
                  type="button"
                  className="inline-edit-circle-btn"
                  title="Vorige dia"
                  aria-label="Vorige dia"
                  disabled={totalSlides <= 1}
                  onClick={() => setCurrentSlideIndex((safeIdx - 1 + totalSlides) % totalSlides)}
                >
                  <span className="material-symbols-rounded" aria-hidden="true">
                    chevron_left
                  </span>
                </button>

                <div
                  className="slide-progress-box is-edit-bar"
                  onClick={() => setBottomSheetMode("reorder")}
                  title="Dia-overzicht & volgorde"
                  style={{ cursor: "pointer" }}
                >
                  <span className="inline-edit-count">
                    Dia {safeIdx + 1} / {totalSlides}
                  </span>
                </div>

                <button
                  type="button"
                  className="inline-edit-circle-btn"
                  title="Volgorde aanpassen"
                  aria-label="Volgorde aanpassen"
                  onClick={() => setBottomSheetMode("reorder")}
                >
                  <span className="material-symbols-rounded" aria-hidden="true">
                    reorder
                  </span>
                </button>

                <button
                  type="button"
                  className="inline-edit-circle-btn"
                  title="Volgende dia"
                  aria-label="Volgende dia"
                  disabled={safeIdx >= totalSlides - 1}
                  onClick={() => setCurrentSlideIndex(Math.min(totalSlides - 1, safeIdx + 1))}
                >
                  <span className="material-symbols-rounded" aria-hidden="true">
                    chevron_right
                  </span>
                </button>
                <button
                  type="button"
                  className="inline-edit-circle-btn"
                  title="Dia toevoegen"
                  aria-label="Dia toevoegen"
                  onClick={() => setBottomSheetMode("add")}
                >
                  <span className="material-symbols-rounded" aria-hidden="true">
                    add
                  </span>
                </button>

                <button
                  type="button"
                  className="inline-edit-circle-btn"
                  title={curSlide?.hidden ? "Dia tonen" : "Dia verbergen"}
                  aria-label={curSlide?.hidden ? "Dia tonen" : "Dia verbergen"}
                  onClick={() => {
                    if (!curSlide) return;
                    const nextSlides = slides.map((s, i) =>
                      i === safeIdx ? { ...s, hidden: !s.hidden } : s
                    );
                    savePresentation({ ...presentation, slides: nextSlides });
                  }}
                >
                  <span className="material-symbols-rounded" aria-hidden="true">
                    {curSlide?.hidden ? "visibility_off" : "visibility"}
                  </span>
                </button>
                <button
                  type="button"
                  className="inline-edit-circle-btn"
                  title="Dia bewerken"
                  aria-label="Dia bewerken"
                  onClick={() => setBottomSheetMode("edit")}
                >
                  <span className="material-symbols-rounded" aria-hidden="true">
                    edit
                  </span>
                </button>

                <button
                  type="button"
                  className="inline-edit-circle-btn"
                  title="Dia verwijderen"
                  aria-label="Dia verwijderen"
                  disabled={totalSlides <= 1}
                  onClick={() => {
                    if (totalSlides <= 1) return;
                    const nextSlides = slides.filter((_, i) => i !== safeIdx);
                    savePresentation({ ...presentation, slides: nextSlides });
                    setCurrentSlideIndex(Math.min(safeIdx, nextSlides.length - 1));
                  }}
                >
                  <span className="material-symbols-rounded" aria-hidden="true">
                    delete
                  </span>
                </button>

                <button
                  type="button"
                  className="inline-edit-circle-btn"
                  title="Klaar"
                  aria-label="Klaar"
                  onClick={() => setInlineEditMode(false)}
                >
                  <span className="material-symbols-rounded" aria-hidden="true">
                    check
                  </span>
                </button>
              </div>
            );
          })()}

          {isEditingSlide && (
            <SlideEditorBottomBar
              slide={slides[activeEditorItem]}
              onUpdateSlide={handleUpdateActiveSlide}
              isPlaying={isPlaying}
            />
          )}
        </div>

        {false && activePage === "slides-editor" && activeEditorItem !== "add" && (
          <EditorRightToolbar
            mode={isEditingSlide ? "slide" : "file"}
            slideDuration={slides[activeEditorItem]?.duration || 8}
            onChangeSlideDuration={handleChangeActiveSlideDuration}
            onDuplicate={handleDuplicateActiveSlide}
            onDelete={handleDeleteActiveSlide}
            canDelete={slides.length > 1}
            onOpenWWFile={handleLoadWWFile}
            onSaveWWFile={handleExportWW}
            onNewPresentation={handleNewPresentation}
            onResetPresentation={handleResetPresentation}
          />
        )}
      </div>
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
