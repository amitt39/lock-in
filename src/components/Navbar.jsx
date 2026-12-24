import logoLight from "/src/assets/logoLight.svg";
import logoDark from "/src/assets/logoDark.svg";
import { Sun, Moon } from "lucide-react";
import { useState, useEffect } from "react";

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
      <div className="flex items-center justify-between py-4 border-b border-line">
        <div className="flex font-bold items-center gap-2 cursor-pointer">
          <img
            src={theme === "light" ? logoLight : logoDark}
            alt="LOCK IN"
            className="w-10 h-10"
          />
          <span>LOCK IN</span>
        </div>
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
