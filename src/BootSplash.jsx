export default function BootSplash({
  statusLines = [],
  exiting = false,
  fadeToBlack = false,
}) {
  const visibleLines = statusLines.filter(Boolean);
  const exitClass = exiting
    ? fadeToBlack
      ? " is-fading-to-black"
      : " is-exiting"
    : "";

  return (
    <div
      className={`boot-stage${exitClass}`}
      role="status"
      aria-live="polite"
      aria-label="Renev View wordt geladen"
    >
      <div className="boot-brand-wordmark" aria-label="Renev View">
        Renev View
      </div>

      {visibleLines.length > 0 && (
        <div className="boot-status-stack">
          {visibleLines.map((line, idx) => (
            <p key={idx} className="boot-status-text is-visible">
              {line}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
