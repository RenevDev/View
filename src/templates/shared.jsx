import { useEffect, useRef, useState } from "react";

export function getDutchGreeting(date = new Date()) {
  const h = date.getHours();
  if (h < 6) return "Goedenacht";
  if (h < 12) return "Goedemorgen";
  if (h < 18) return "Goedemiddag";
  return "Goedenavond";
}

export function formatSlideText(text, date = new Date()) {
  if (text == null) return "";
  return String(text).replace(/<groet>/gi, () => getDutchGreeting(date));
}

export function useGreetingClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export function EditableText({
  tag: Tag = "div",
  className = "",
  value = "",
  placeholder = "Klik om te typen...",
  onChange,
  multiline = false,
  onEnterKey,
}) {
  const elRef = useRef(null);

  useEffect(() => {
    const el = elRef.current;
    if (!el) return;
    if (document.activeElement !== el && el.innerText !== (value || "")) {
      el.innerText = value || "";
    }
  }, [value]);

  return (
    <Tag
      ref={elRef}
      contentEditable
      suppressContentEditableWarning
      className={`live-editable ${className}`}
      data-placeholder={placeholder}
      onInput={(e) => {
        onChange?.(e.currentTarget.innerText);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" && !multiline) {
          e.preventDefault();
          if (onEnterKey) {
            onEnterKey();
          } else {
            e.currentTarget.blur();
          }
        }
      }}
      onPaste={(e) => {
        e.preventDefault();
        const text = e.clipboardData.getData("text/plain");
        document.execCommand("insertText", false, text);
      }}
    />
  );
}

function renderInlineMarkdown(text) {
  const parts = [];
  const regex = /(\*\*[^*]+\*\*|__[^_]+__|\*[^*]+\*|_[^_]+_|~~[^~]+~~|==[^=]+==|`[^`]+`)/g;
  let lastIdx = 0;
  let match;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIdx) {
      parts.push(text.slice(lastIdx, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") || token.startsWith("__")) {
      parts.push(<strong key={key++}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("~~")) {
      parts.push(<s key={key++}>{token.slice(2, -2)}</s>);
    } else if (token.startsWith("==")) {
      parts.push(
        <mark
          key={key++}
          style={{
            background: "rgba(255, 230, 100, 0.35)",
            color: "inherit",
            padding: "0 4px",
            borderRadius: 4,
          }}
        >
          {token.slice(2, -2)}
        </mark>
      );
    } else if (token.startsWith("`")) {
      parts.push(<code key={key++}>{token.slice(1, -1)}</code>);
    } else {
      parts.push(<em key={key++}>{token.slice(1, -1)}</em>);
    }
    lastIdx = regex.lastIndex;
  }

  if (lastIdx < text.length) {
    parts.push(text.slice(lastIdx));
  }
  return parts.length > 0 ? parts : text;
}

export function SlideBodyParagraphs({ body }) {
  const now = useGreetingClock();
  if (!body) return null;
  const rawText = Array.isArray(body) ? body.join("\n\n") : String(body);
  const lines = rawText.split(/\r?\n/);

  const blocks = [];
  let listItems = [];
  let listType = null;
  let paraLines = [];

  const flushPara = () => {
    if (paraLines.length > 0) {
      const joined = paraLines.join("\n");
      blocks.push({ type: "p", text: joined });
      paraLines = [];
    }
  };

  const flushList = () => {
    if (listItems.length > 0) {
      blocks.push({ type: listType, items: listItems });
      listItems = [];
      listType = null;
    }
  };

  for (const line of lines) {
    const hrMatch = line.match(/^\s*---+\s*$/);
    const smallMatch = line.match(/^\s*-#\s+(.+)$/);
    const hMatch = line.match(/^\s*(#{1,3})\s+(.+)$/);
    const quoteMatch = line.match(/^\s*>\s*(.+)$/);
    const ulMatch = line.match(/^\s*[-*]\s+(.+)$/);
    const olMatch = line.match(/^\s*\d+\.\s+(.+)$/);
    if (hrMatch) {
      flushPara();
      flushList();
      blocks.push({ type: "hr" });
    } else if (smallMatch) {
      flushPara();
      flushList();
      blocks.push({ type: "small", text: smallMatch[1] });
    } else if (hMatch) {
      flushPara();
      flushList();
      blocks.push({ type: "h", level: hMatch[1].length, text: hMatch[2] });
    } else if (quoteMatch) {
      flushPara();
      flushList();
      blocks.push({ type: "quote", text: quoteMatch[1] });
    } else if (ulMatch) {
      flushPara();
      if (listType && listType !== "ul") flushList();
      listType = "ul";
      listItems.push(ulMatch[1]);
    } else if (olMatch) {
      flushPara();
      if (listType && listType !== "ol") flushList();
      listType = "ol";
      listItems.push(olMatch[1]);
    } else {
      flushList();
      paraLines.push(line);
    }
  }
  flushPara();
  flushList();

  return (
    <div className="slide-body-group">
      {blocks.map((block, idx) => {
        if (block.type === "hr") {
          return (
            <hr
              key={idx}
              style={{
                border: "none",
                borderTop: "1px solid currentColor",
                opacity: 0.2,
                margin: "12px 0",
              }}
            />
          );
        }
        if (block.type === "small") {
          return (
            <p
              key={idx}
              style={{ fontSize: "0.5em", lineHeight: 1.25, opacity: 0.78, margin: 0 }}
            >
              {renderInlineMarkdown(formatSlideText(block.text, now))}
            </p>
          );
        }
        if (block.type === "h") {
          const Tag = block.level === 1 ? "h2" : block.level === 2 ? "h3" : "h4";
          const sizes = { 1: "1.45em", 2: "1.25em", 3: "1.1em" };
          return (
            <Tag
              key={idx}
              className="slide-body-heading"
              style={{
                fontSize: sizes[block.level] || "1.2em",
                fontWeight: 600,
                margin: "0.35em 0 0.15em",
                lineHeight: 1.2,
              }}
            >
              {renderInlineMarkdown(formatSlideText(block.text, now))}
            </Tag>
          );
        }
        if (block.type === "quote") {
          return (
            <blockquote
              key={idx}
              style={{
                margin: "8px 0",
                padding: "6px 14px",
                borderLeft: "4px solid currentColor",
                opacity: 0.88,
                fontStyle: "italic",
              }}
            >
              {renderInlineMarkdown(formatSlideText(block.text, now))}
            </blockquote>
          );
        }
        if (block.type === "ul") {
          return (
            <ul key={idx} className="slide-bullets">
              {block.items.map((item, i) => (
                <li key={i}>{renderInlineMarkdown(formatSlideText(item, now))}</li>
              ))}
            </ul>
          );
        }
        if (block.type === "ol") {
          return (
            <ol key={idx} className="slide-bullets">
              {block.items.map((item, i) => (
                <li key={i}>{renderInlineMarkdown(formatSlideText(item, now))}</li>
              ))}
            </ol>
          );
        }
        return (
          <p key={idx} className="slide-body-text" style={{ whiteSpace: "pre-line" }}>
            {renderInlineMarkdown(formatSlideText(block.text, now))}
          </p>
        );
      })}
    </div>
  );
}


export function EditableMarkdownText({
  value = "",
  className = "",
  placeholder = "Klik om te typen...",
  onChange,
}) {
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <div
        onBlur={() => setEditing(false)}
        style={{ width: "100%" }}
      >
        <EditableText
          tag="div"
          className={className}
          value={value}
          placeholder={placeholder}
          multiline
          onChange={onChange}
        />
      </div>
    );
  }

  const hasText = String(value || "").trim().length > 0;
  return (
    <div
      className={`live-editable ${className}`}
      style={{ cursor: "text", width: "100%" }}
      onClick={() => setEditing(true)}
      title="Klik om te bewerken"
    >
      {hasText ? (
        <SlideBodyParagraphs body={value} />
      ) : (
        <span style={{ opacity: 0.45 }}>{placeholder}</span>
      )}
    </div>
  );
}
