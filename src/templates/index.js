import "./templates.css";
import WeatherDetailTemplate from "./WeatherDetailTemplate";
import TitleTemplate from "./TitleTemplate";
import TitleSmallTemplate from "./TitleSmallTemplate";
import TextTemplate from "./TextTemplate";
import ImageTemplate from "./ImageTemplate";
import YouTubeTemplate from "./YouTubeTemplate";
import VimeoTemplate from "./VimeoTemplate";
import VideoTemplate from "./VideoTemplate";
import PresentTodayTemplate from "./PresentTodayTemplate";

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
    id: "youtube",
    category: "Video",
    name: "YouTube",
    description: "YouTube-video op volledig scherm.",
    fields: ["videoUrl"],
  },
  {
    id: "vimeo",
    category: "Video",
    name: "Vimeo",
    description: "Vimeo-video op volledig scherm.",
    fields: ["videoUrl"],
  },
  {
    id: "video",
    category: "Video",
    name: "Video upload",
    description: "Eigen video (.mp4 / .webm) op volledig scherm.",
    fields: ["videoUrl"],
  },
  {
    id: "weather-detail",
    category: "Weer",
    name: "Weer",
    description: "Actueel weer met temperatuur, zonsondergang, wind en vochtigheid.",
    fields: ["location", "country", "useFahrenheit"],
  },
  {
    id: "present-today",
    category: "Overige",
    name: "Vandaag aanwezig",
    description: "Toont wie er vandaag aanwezig is met foto en functie.",
    fields: ["title"],
  },
];

export const TEMPLATE_COMPONENTS = {
  "weather-detail": WeatherDetailTemplate,
  title: TitleTemplate,
  "title-small": TitleSmallTemplate,
  text: TextTemplate,
  image: ImageTemplate,
  youtube: YouTubeTemplate,
  vimeo: VimeoTemplate,
  video: VideoTemplate,
  "present-today": PresentTodayTemplate,
};
