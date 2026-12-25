import { useEffect, useState } from "react";
import Navbar from "./components/Navbar";
import AllTopics from "./components/AllTopics";
import Today from "./components/Today";
import { priorityLabels } from "./topicPriorities";

function PriorityFilter({ value, onChange }) {
  return (
    <fieldset
      aria-label="Topic priority"
      className="ms-auto flex min-w-0 max-w-full flex-wrap justify-end rounded-[8px] bg-[var(--tint)] p-0"
    >
      {["All", ...Object.keys(priorityLabels)].map((option) => (
        <label key={option} className="cursor-pointer">
          <input
            type="radio"
            name="topic-priority"
            value={option}
            checked={option === value}
            onChange={() => onChange(option)}
            className="peer sr-only"
          />
          <span className="flex min-h-6 items-center justify-center whitespace-nowrap rounded-[6px] px-2 text-xs font-medium text-muted transition-colors duration-150 ease-[ease] hover:bg-[var(--tint)] hover:text-fg peer-checked:bg-[color-mix(in_srgb,var(--text)_12%,var(--bg))] peer-checked:text-fg peer-focus-visible:outline-1 peer-focus-visible:outline-offset-[-1px] motion-reduce:transition-none max-[380px]:px-1.25">
            {priorityLabels[option] ?? option}
          </span>
        </label>
      ))}
    </fieldset>
  );
}

function App() {
  const [tab, setTab] = useState("today");
  const [priority, setPriority] = useState("All");

  useEffect(() => {
    // Navbar reads this key and controls the light class on the document.
    const root = document.documentElement;
    function saveTheme() {
      const theme = root.classList.contains("light") ? "light" : "dark";
      try {
        localStorage.setItem("theme", theme);
      } catch {
        // Theme switching still works when storage is full.
      }
    }

    const observer = new MutationObserver(saveTheme);
    observer.observe(root, { attributeFilter: ["class"] });
    saveTheme();
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <div className="mx-auto grid h-dvh w-full max-w-175 grid-rows-[auto_auto_minmax(0,1fr)] overflow-clip max-[700px]:px-4">
        <Navbar />
        <nav className={tab === "all"
          ? "flex flex-wrap items-center gap-x-4 gap-y-1 pb-2 text-sm"
          : "flex gap-4 pb-3 text-sm"}
        >
          {["today", "all"].map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={tab === name}
              className={tab === name ? "font-bold underline" : "text-muted"}
              onClick={() => setTab(name)}
            >
              {name === "today" ? "Today" : "All topics"}
            </button>
          ))}
          {tab === "all" && <PriorityFilter value={priority} onChange={setPriority} />}
        </nav>
        {tab === "today" ? <Today /> : <AllTopics priority={priority} />}
      </div>
    </>
  );
}

export default App;
