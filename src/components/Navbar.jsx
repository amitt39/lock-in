import logoLight from "/src/assets/logoLight.svg";
import logoDark from "/src/assets/logoDark.svg";
import { Sun, Moon } from "lucide-react";
import { useState, useEffect } from "react";
import { localCalendarDate } from "../learning/dailyPlanStore";

const monthFormat = new Intl.DateTimeFormat("en-US", { month: "short" });

function formatTime(date) {
  return [date.getHours(), date.getMinutes(), date.getSeconds()]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
}

function NavbarClock() {
  const [now, setNow] = useState(() => new Date());
  const time = formatTime(now);
  const date = localCalendarDate(now);
  const [year, , day] = date.split("-");
  const month = monthFormat.format(now).toUpperCase();

  useEffect(() => {
    let timeout;
    function tick() {
      clearTimeout(timeout);
      const now = new Date();
      setNow(now);
      timeout = setTimeout(tick, 1000 - now.getMilliseconds());
    }
    tick();
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearTimeout(timeout);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);

  return (
    <div className="grid justify-items-center gap-0.5 whitespace-nowrap font-mono leading-tight text-muted tabular-nums">
      <time dateTime={time} className="text-sm max-[350px]:text-xs">{time}</time>
      <time dateTime={date} className="text-xs">{[day, month, year].join(".")}</time>
    </div>
  );
}

export default function Navbar({ children }) {
  const [theme, setTheme] = useState(() => (
    document.documentElement.classList.contains("light") ? "light" : "dark"
  ));

  function toggleTheme() {
    setTheme(theme === "dark" ? "light" : "dark");
  }

  useEffect(() => {
    document.documentElement.classList.toggle("light", theme === "light");
  }, [theme]);

  return (
    <>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center py-4">
        <div className="flex font-bold items-center gap-2 cursor-pointer max-[350px]:gap-1">
          <img
            src={theme === "light" ? logoLight : logoDark}
            alt="LOCK IN"
            className="w-7 h-7"
          />
          <span className="max-[315px]:hidden">LOCK IN</span>
        </div>
        <NavbarClock />
        <div className="flex items-center gap-4 justify-self-end whitespace-nowrap max-[350px]:gap-2">
          {children}
          <button type="button" aria-label="Toggle theme" onClick={toggleTheme}>
            {theme === "light" ? (
              <Moon size={18} strokeWidth={1.5} />
            ) : (
              <Sun size={18} strokeWidth={1.5} />
            )}
          </button>
        </div>
      </div>
    </>
  );
}
