import SlideFrame from "./SlideFrame";
import { EditableMarkdownText, EditableText, SlideBodyParagraphs, formatSlideText, useGreetingClock } from "./shared";

export default function TitleTemplate({ slide, editable = false, onUpdate }) {
  const now = useGreetingClock();
  const align = slide.titleAlign || "bottom-left";
  const hasSubtitle = (slide.subtitle || "").trim().length > 0;

  return (
    <SlideFrame
      align={align}
      padding="lg"
      bgIcon={slide.bgIcon}
      bgIconAnimation={slide.bgIconAnimation}
    >
      {editable ? (
        <>
          <EditableText
            tag="h1"
            className="ww-mega-title"
            value={slide.title}
            placeholder="Klik om titel in te voeren..."
            onChange={(val) => onUpdate?.({ title: val })}
          />
          <EditableMarkdownText
            className="ww-mega-subtitle"
            value={slide.subtitle}
            placeholder="Klik om ondertitel in te voeren..."
            onChange={(val) => onUpdate?.({ subtitle: val })}
          />
        </>
      ) : (
        <>
          <h1 className="ww-mega-title">{formatSlideText(slide.title, now)}</h1>
          {hasSubtitle && (
            <div className="ww-mega-subtitle">
              <SlideBodyParagraphs body={slide.subtitle} />
            </div>
          )}
        </>
      )}
    </SlideFrame>
  );
}
