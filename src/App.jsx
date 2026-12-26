import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Navbar from "./components/Navbar";
import GradualBlur from "./components/GradualBlur";
import AllTopics from "./components/AllTopics";
import Today from "./components/Today";
import SignIn from "./components/SignIn";
import { supabase } from "./supabase";

function App() {
  const [tab, setTab] = useState("today");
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

  useLayoutEffect(() => {
    if (session !== undefined) document.getElementById("startup-screen")?.remove();
  }, [session]);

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
    // The startup screen reads this key before Navbar mounts.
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

  if (session === undefined) return null;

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
              <nav className="flex gap-4 pb-3 text-sm">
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
              </nav>
            )}
          </div>
        </header>
        {session === null && <SignIn />}
        {session && (
          <>
            {signOutError && <p role="alert" className="absolute inset-x-0 bottom-4 z-20 mx-auto w-fit rounded-md border border-line bg-surface px-3 py-2 text-sm">{signOutError}</p>}
            {showTimeline ? (
              <Today key={session.user.id} userId={session.user.id} />
            ) : <AllTopics key={session.user.id} userId={session.user.id} />}
          </>
        )}
      </div>
    </>
  );
}

export default App;
