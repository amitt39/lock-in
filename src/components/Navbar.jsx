import logoLight from "/src/assets/logoLight.svg";
import logoDark from "/src/assets/logoDark.svg";
import { Sun, Moon } from "lucide-react";
import { useState, useEffect } from "react";

function formatTime(date) {
  return [date.getHours(), date.getMinutes(), date.getSeconds()]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
}

function NavbarClock() {
  const [time, setTime] = useState(() => formatTime(new Date()));

  useEffect(() => {
    let timeout;
    function tick() {
      clearTimeout(timeout);
      const now = new Date();
      setTime(formatTime(now));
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
    <time dateTime={time} className="whitespace-nowrap font-mono text-sm text-muted tabular-nums max-[350px]:text-xs">
      {time}
    </time>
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
