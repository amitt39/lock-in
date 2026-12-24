import logoLight from "/src/assets/logoLight.svg";
import logoDark from "/src/assets/logoDark.svg";
import { Sun, Moon } from "lucide-react";
import { useState, useEffect } from "react";

function Clock() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const time = now.toTimeString().slice(0, 8);
  return (
    <time
      dateTime={time}
      className="absolute left-1/2 -translate-x-1/2 font-mono text-sm text-muted tabular-nums max-[360px]:text-xs"
    >
      {time}
    </time>
  );
}

export default function Navbar() {
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem("theme") || "dark";
  });

  function toggleTheme() {
    setTheme(theme === "dark" ? "light" : "dark");
  }

  useEffect(() => {
    document.documentElement.classList.toggle("light", theme === "light");
  }, [theme]);

  return (
    <>
      <div className="relative flex items-center justify-between py-4">
        <div className="flex font-bold items-center gap-2 cursor-pointer max-[330px]:gap-1">
          <img
            src={theme === "light" ? logoLight : logoDark}
            alt="LOCK IN"
            className="w-10 h-10"
          />
          <span className="max-[315px]:hidden">LOCK IN</span>
        </div>
        <Clock />
        <button onClick={toggleTheme}>
          {theme === "light" ? (
            <Moon size={18} strokeWidth={1.5} />
          ) : (
            <Sun size={18} strokeWidth={1.5} />
          )}
        </button>
      </div>
    </>
  );
}
