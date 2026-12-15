import SlideFrame from "./SlideFrame";
import { EditableMarkdownText, EditableText, SlideBodyParagraphs, formatSlideText, useGreetingClock } from "./shared";

export default function TextTemplate({ slide, editable = false, onUpdate }) {
  const now = useGreetingClock();
  const bullets = slide.bullets || [];

  return (
    <SlideFrame
      align="top-left"
      padding="lg"
      bgIcon={slide.bgIcon}
      bgIconAnimation={slide.bgIconAnimation}
    >
      <div className="slide-text-container" style={{ width: "100%" }}>
        {editable ? (
          <>
            <EditableText
              tag="h2"
              className="slide-title"
              value={slide.title}
              placeholder="Titel..."
              onChange={(val) => onUpdate?.({ title: val })}
            />
            <EditableMarkdownText
              className="slide-body-text"
              value={
                Array.isArray(slide.body)
                  ? slide.body.join("\n\n")
                  : slide.body || ""
              }
              placeholder="Tekst..."
              onChange={(val) => onUpdate?.({ body: val })}
            />
            {bullets.length > 0 && (
              <ul className="slide-bullets">
                {bullets.map((item, idx) => (
                  <li key={idx} className="live-bullet-item">
                    <EditableText
                      tag="span"
                      value={item}
                      placeholder="Punt..."
                      onChange={(val) => {
                        const next = [...bullets];
                        next[idx] = val;
                        onUpdate?.({ bullets: next });
                      }}
                      onEnterKey={() => {
                        const next = [...bullets];
                        next.splice(idx + 1, 0, "");
                        onUpdate?.({ bullets: next });
                      }}
                    />
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <>
            {slide.title && <h2 className="slide-title">{formatSlideText(slide.title, now)}</h2>}
            <SlideBodyParagraphs body={slide.body} />
            {bullets.length > 0 && (
              <ul className="slide-bullets">
                {bullets.map((item, idx) => (
                  <li key={idx}>{formatSlideText(item, now)}</li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </SlideFrame>
  );
}
