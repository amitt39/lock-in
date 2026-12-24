import { useEffect } from "react";
import Navbar from "./components/Navbar";
import TopicList from "./components/TopicList";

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
      <div className="mx-auto grid h-dvh w-full max-w-175 grid-rows-[auto_minmax(0,1fr)] overflow-clip max-[700px]:px-4">
        <Navbar />
        <TopicList />
      </div>
    </>
  );
}

export default App;
