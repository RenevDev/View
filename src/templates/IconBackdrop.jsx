const ICON_SLOTS = [
  { top: "8%", left: "6%", size: 42, delay: "0s", dur: "9s" },
  { top: "14%", left: "78%", size: 54, delay: "-2s", dur: "11s" },
  { top: "24%", left: "32%", size: 36, delay: "-4s", dur: "10s" },
  { top: "30%", left: "90%", size: 44, delay: "-1.5s", dur: "8.5s" },
  { top: "45%", left: "12%", size: 50, delay: "-3s", dur: "12s" },
  { top: "50%", left: "62%", size: 38, delay: "-5s", dur: "9.5s" },
  { top: "64%", left: "84%", size: 48, delay: "-2.5s", dur: "10.5s" },
  { top: "70%", left: "26%", size: 40, delay: "-6s", dur: "11.5s" },
  { top: "82%", left: "50%", size: 52, delay: "-1s", dur: "9s" },
  { top: "84%", left: "8%", size: 36, delay: "-3.5s", dur: "10s" },
  { top: "18%", left: "54%", size: 34, delay: "-4.5s", dur: "11s" },
  { top: "76%", left: "72%", size: 42, delay: "-2.2s", dur: "8.8s" },
];

export default function IconBackdrop({ icon, animation = "float" }) {
  const name = String(icon || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  if (!name) return null;

  return (
    <div className={`ww-icon-backdrop anim-${animation || "float"}`} aria-hidden="true">
      {ICON_SLOTS.map((slot, idx) => (
        <span
          key={idx}
          className="material-symbols-rounded ww-icon-backdrop-item"
          style={{
            top: slot.top,
            left: slot.left,
            fontSize: slot.size,
            animationDelay: slot.delay,
            animationDuration: slot.dur,
          }}
        >
          {name}
        </span>
      ))}
    </div>
  );
}
