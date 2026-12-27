import "./templates.css";
import WeatherDetailTemplate from "./WeatherDetailTemplate";
import TitleTemplate from "./TitleTemplate";
import TitleSmallTemplate from "./TitleSmallTemplate";
import TextTemplate from "./TextTemplate";
import ImageTemplate from "./ImageTemplate";
import SlideshowTemplate from "./SlideshowTemplate";
import CalendarTemplate from "./CalendarTemplate";
import ClockHubTemplate from "./ClockHubTemplate";
import AnalogClockTemplate from "./AnalogClockTemplate";
import PhotoClockTemplate from "./PhotoClockTemplate";
import WidgetsTemplate from "./WidgetsTemplate";

export const WW_TEMPLATES = [
  {
    id: "title",
    category: "Tekst",
    name: "Megatiteldia",
    description: "Extra grote titel met optionele ondertitel en afbeelding.",
    fields: ["title", "subtitle"],
  },
  {
    id: "title-small",
    category: "Tekst",
    name: "Titeldia",
    description: "Kleinere titel met optionele ondertitel en afbeelding.",
    fields: ["title", "subtitle"],
  },
  {
    id: "text",
    category: "Tekst",
    name: "Titel en tekst",
    description: "Titel met hoofdtekst, markdown en optionele afbeelding.",
    fields: ["title", "body", "bullets"],
  },
  {
    id: "image",
    category: "Afbeelding",
    name: "Afbeelding",
    description: "Alleen een grote afbeelding.",
    fields: ["image"],
  },
  {
    id: "slideshow",
    category: "Afbeelding",
    name: "Diavoorstelling",
    description: "Wissel automatisch tussen meerdere foto's.",
    fields: ["images"],
  },
  {
    id: "photo-clock",
    category: "Klok & Widgets",
    name: "Foto met tijd",
    description: "Grote digitale klok over een foto met optioneel onderschrift.",
    fields: ["image", "title", "subtitle"],
  },
  {
    id: "clock-hub",
    category: "Klok & Widgets",
    name: "Klok & Weer",
    description: "Datum, analoge en digitale klok samen met het actuele weer.",
    fields: ["location", "country"],
  },
  {
    id: "clock-analog",
    category: "Klok & Widgets",
    name: "Analoge klok",
    description: "Grote grafische of minimalistische analoge klok.",
    fields: ["clockStyle"],
  },
  {
    id: "calendar",
    category: "Klok & Widgets",
    name: "Kalender",
    description: "Overzichtelijke maandkalender met live tijd.",
    fields: [],
  },
  {
    id: "widgets",
    category: "Klok & Widgets",
    name: "Widgets",
    description: "Voeg 2×2 widgets toe zoals klok, datum, weer, kalender en notitie.",
    fields: ["widgets"],
  },
  {
    id: "weather-detail",
    category: "Weer",
    name: "Weer",
    description: "Actueel weer met temperatuur, zonsondergang, wind en vochtigheid.",
    fields: ["location", "country", "useFahrenheit"],
  },
];

export const TEMPLATE_COMPONENTS = {
  "weather-detail": WeatherDetailTemplate,
  title: TitleTemplate,
  "title-small": TitleSmallTemplate,
  text: TextTemplate,
  image: ImageTemplate,
  slideshow: SlideshowTemplate,
  "photo-clock": PhotoClockTemplate,
  "clock-hub": ClockHubTemplate,
  "clock-analog": AnalogClockTemplate,
  calendar: CalendarTemplate,
  widgets: WidgetsTemplate,
};
