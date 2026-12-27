import { useEffect, useState } from "react";
import SlideFrame from "./SlideFrame";

const MONTH_NAMES = [
  "Januari", "Februari", "Maart", "April", "Mei", "Juni",
  "Juli", "Augustus", "September", "Oktober", "November", "December",
];
const WEEKDAYS = ["M", "D", "W", "D", "V", "Z", "Z"];

export default function CalendarTemplate({ slide }) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(t);
  }, []);

  const year = now.getFullYear();
  const month = now.getMonth();
  const todayDate = now.getDate();

  const firstDay = new Date(year, month, 1);
  const startOffset = (firstDay.getDay() + 6) % 7; // maandag = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prevMonthDays = new Date(year, month, 0).getDate();

  const cells = [];
  for (let i = startOffset - 1; i >= 0; i--) {
    cells.push({ day: prevMonthDays - i, outside: true, today: false });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ day: d, outside: false, today: d === todayDate });
  }
  while (cells.length % 7 !== 0) {
    cells.push({ day: cells.length - startOffset - daysInMonth + 1, outside: true, today: false });
  }

  const timeStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

  return (
    <SlideFrame align="full" padding="lg" bgIcon={slide?.bgIcon} bgIconAnimation={slide?.bgIconAnimation}>
      <div className="ww-cal-wrap">
        <div className="ww-cal-header">
          <span className="ww-cal-month">
            {MONTH_NAMES[month]} {year}
          </span>
          <span className="ww-cal-time">{timeStr}</span>
        </div>

        <div className="ww-cal-grid">
          {WEEKDAYS.map((wd, idx) => (
            <div key={idx} className="ww-cal-weekday">
              {wd}
            </div>
          ))}
          {cells.map((cell, idx) => (
            <div
              key={idx}
              className={`ww-cal-day${cell.outside ? " is-outside" : ""}${cell.today ? " is-today" : ""}`}
            >
              <span>{cell.day}</span>
            </div>
          ))}
        </div>
      </div>
    </SlideFrame>
  );
}
