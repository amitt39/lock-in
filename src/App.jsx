import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Navbar from "./components/Navbar";
import GradualBlur from "./components/GradualBlur";
import AllTopics from "./components/AllTopics";
import Today from "./components/Today";
import SignIn from "./components/SignIn";
import { supabase } from "./supabase";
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
  const [session, setSession] = useState(undefined);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const headerRef = useRef(null);
  const showTimeline = Boolean(session && tab === "today");

  useLayoutEffect(() => {
    if (!showTimeline) return;
    const header = headerRef.current;
    const frame = header.parentElement;
    function measureHeader() {
      frame.style.setProperty("--today-header-height", `${header.getBoundingClientRect().height}px`);
    }
    measureHeader();
    const observer = new ResizeObserver(measureHeader);
    observer.observe(header);
    return () => {
      observer.disconnect();
      frame.style.removeProperty("--today-header-height");
    };
  }, [showTimeline]);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => setSession(nextSession),
    );
    return () => subscription.unsubscribe();
  }, []);

  async function signOut() {
    setSigningOut(true);
    setSignOutError("");
    try {
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) throw error;
    } catch {
      setSignOutError("Could not sign out. Please try again.");
    } finally {
      setSigningOut(false);
    }
  }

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
      <div className="relative mx-auto grid h-dvh w-full max-w-175 grid-rows-[auto_minmax(0,1fr)] overflow-clip max-[700px]:px-4">
        <header ref={headerRef} className="pointer-events-none relative z-10 col-start-1 row-start-1">
          {showTimeline && (
            <GradualBlur
              position="top"
              height="calc(100% + 1.5rem)"
              strength={1.6}
              layers={8}
              curve="linear"
              exponential
              tint="color-mix(in srgb, var(--bg) 78%, transparent)"
              autoHide
              container="#today-timeline"
              zIndex={0}
            />
          )}
          <div className="relative z-10 [&_button]:pointer-events-auto">
            <Navbar>
              {session && (
                <button
                  type="button"
                  className="text-sm text-muted hover:text-fg"
                  disabled={signingOut}
                  onClick={signOut}
                >
                  {signingOut ? "Signing out…" : "Sign out"}
                </button>
              )}
            </Navbar>
            {session && (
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
                {tab === "all" && <div className="pointer-events-auto ms-auto min-w-0"><PriorityFilter value={priority} onChange={setPriority} /></div>}
              </nav>
            )}
          </div>
        </header>
        {session === undefined && <p role="status" className="py-3 text-sm text-muted">Checking sign-in…</p>}
        {session === null && <SignIn />}
        {session && (
          <>
            {signOutError && <p role="alert" className="absolute inset-x-0 bottom-4 z-20 mx-auto w-fit rounded-md border border-line bg-surface px-3 py-2 text-sm">{signOutError}</p>}
            {showTimeline ? (
              <Today key={session.user.id} userId={session.user.id} />
            ) : <AllTopics key={session.user.id} userId={session.user.id} priority={priority} />}
          </>
        )}
      </div>
    </>
  );
}

export default App;
