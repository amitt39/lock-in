import logoLight from "/src/assets/logoLight.svg";
import logoDark from "/src/assets/logoDark.svg";
import { Sun, Moon } from "lucide-react";
import { useState, useEffect } from "react";

export default function Navbar({ children }) {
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
      <div className="flex items-center justify-between py-4">
        <div className="flex font-bold items-center gap-2 cursor-pointer max-[350px]:gap-1">
          <img
            src={theme === "light" ? logoLight : logoDark}
            alt="LOCK IN"
            className="w-7 h-7"
          />
          <span className="max-[315px]:hidden">LOCK IN</span>
        </div>
        <div className="flex items-center gap-4">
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
