import IconBackdrop from "./IconBackdrop";

export default function SlideFrame({
  align = "center",
  padding = "md",
  className = "",
  style,
  bgIcon = "",
  bgIconAnimation = "float",
  children,
}) {
  return (
    <div
      className={`ww-slide-frame ww-align-${align} ww-pad-${padding} ${className}`.trim()}
      style={{ position: "relative", overflow: "hidden", ...style }}
    >
      {bgIcon && <IconBackdrop icon={bgIcon} animation={bgIconAnimation} />}
      <div style={{ position: "relative", zIndex: 1, width: "100%", display: "contents" }}>
        {children}
      </div>
    </div>
  );
}
