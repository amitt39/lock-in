import { useEffect } from "react";
import Navbar from "./components/Navbar";
import curriculum from "../data/topics";
import TopicList from "./components/TopicList";

const topics = curriculum.map((topic) => ({
  ...topic,
  depth: topic.depth?.trim().toLowerCase() === "awareness" ? "awareness" : "master",
}));

function App() {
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
      <div className="mx-auto flex h-dvh w-full max-w-175 flex-col">
        <Navbar />
        <TopicList topics={topics} />
      </div>
    </>
  );
}

export default App;
