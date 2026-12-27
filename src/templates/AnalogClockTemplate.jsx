import { useEffect, useState } from "react";
import SlideFrame from "./SlideFrame";

const SHORT_DAYS = ["ZO", "MA", "DI", "WO", "DO", "VR", "ZA"];

export default function AnalogClockTemplate({ slide }) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const styleMode = slide?.clockStyle === "minimal" ? "minimal" : "graphic";
  const hours = now.getHours() % 12;
  const minutes = now.getMinutes();
  const seconds = now.getSeconds();
  const hourDeg = hours * 30 + minutes * 0.5;
  const minDeg = minutes * 6 + seconds * 0.1;
  const secDeg = seconds * 6;
  const dateLabel = `${SHORT_DAYS[now.getDay()]} ${now.getDate()}`;

  return (
    <SlideFrame align="center" padding="md" bgIcon={slide?.bgIcon} bgIconAnimation={slide?.bgIconAnimation}>
      <div className={`ww-analog-wrap is-${styleMode}`}>
        {styleMode === "graphic" ? (
          <div className="ww-analog-graphic-face">
            <span className="ww-ag-num is-12">12</span>
            <span className="ww-ag-num is-3">3</span>
            <span className="ww-ag-num is-6">6</span>
            <span className="ww-ag-num is-9">9</span>
            <span className="ww-ag-date">{dateLabel}</span>
            <svg viewBox="0 0 200 200" className="ww-analog-hands-svg" aria-hidden="true">
              <line x1="100" y1="100" x2="100" y2="54" transform={`rotate(${hourDeg} 100 100)`} className="ww-ag-hand-hour" />
              <line x1="100" y1="100" x2="100" y2="26" transform={`rotate(${minDeg} 100 100)`} className="ww-ag-hand-min" />
              <line x1="100" y1="116" x2="100" y2="20" transform={`rotate(${secDeg} 100 100)`} className="ww-ag-hand-sec" />
              <circle cx="100" cy="100" r="5" className="ww-ag-center" />
            </svg>
          </div>
        ) : (
          <div className="ww-analog-minimal-face">
            <svg viewBox="0 0 200 200" className="ww-analog-hands-svg" aria-hidden="true">
              {Array.from({ length: 12 }).map((_, i) => {
                const angle = ((i + 1) * 30 * Math.PI) / 180;
                const x = 100 + Math.sin(angle) * 74;
                const y = 100 - Math.cos(angle) * 74;
                return (
                  <text key={i} x={x} y={y} textAnchor="middle" dominantBaseline="central" className="ww-am-num">
                    {i + 1}
                  </text>
                );
              })}
              <line x1="100" y1="100" x2="100" y2="56" transform={`rotate(${hourDeg} 100 100)`} className="ww-ag-hand-hour" />
              <line x1="100" y1="100" x2="100" y2="30" transform={`rotate(${minDeg} 100 100)`} className="ww-ag-hand-min" />
              <line x1="100" y1="114" x2="100" y2="24" transform={`rotate(${secDeg} 100 100)`} className="ww-ag-hand-sec" />
              <circle cx="100" cy="100" r="4.5" className="ww-ag-center" />
            </svg>
          </div>
        )}
      </div>
    </SlideFrame>
  );
}
