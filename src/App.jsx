import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Navbar from "./components/Navbar";
import GradualBlur from "./components/GradualBlur";
import AllTopics from "./components/AllTopics";
import Today from "./components/Today";
import LearningGoal from "./components/LearningGoal";
import MilestoneProposals from "./components/MilestoneProposals";
import SignIn from "./components/SignIn";
import { supabase } from "./supabase";
import { readTopicView, topicViewHash } from "./learning/topicNavigation";

const todayView = { tab: "today" };

function readView() {
  const saved = window.history.state?.lockInView;
  const { hash } = window.location;
  if (saved && (!hash || topicViewHash(saved) === hash)) return saved;
  return readTopicView(hash) ?? todayView;
}

function App() {
  const [view, setView] = useState(readView);
  const [session, setSession] = useState(undefined);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const headerRef = useRef(null);
  const goingBack = useRef(false);
  const showTimeline = Boolean(session && view.tab === "today");

  useEffect(() => {
    function restoreView() {
      goingBack.current = false;
      setView(readView());
    }
    window.addEventListener("popstate", restoreView);
    window.addEventListener("hashchange", restoreView);
    return () => {
      window.removeEventListener("popstate", restoreView);
      window.removeEventListener("hashchange", restoreView);
    };
  }, []);

  function navigate(next, replace = false) {
    if (goingBack.current) return;
    const state = { ...window.history.state, lockInView: next };
    const url = window.location.pathname + window.location.search + topicViewHash(next);
    if (replace) window.history.replaceState(state, "", url);
    else window.history.pushState(state, "", url);
    setView(next);
  }

  function goUp(parentTopicId) {
    if (goingBack.current) return;
    if (view.hasParent) {
      goingBack.current = true;
      window.history.back();
      return;
    }
    const { subjectId, moduleId, topicId } = view;
    navigate({
      tab: "all",
      ...(moduleId && { subjectId }),
      ...(topicId && { moduleId }),
      ...(parentTopicId && { topicId: parentTopicId }),
    }, true);
  }

  function selectSubject(subjectId) {
    if (view.subjectId === subjectId) {
      goUp();
      return;
    }
    // Switching accordion sections keeps one subject entry above the overview.
    navigate({ tab: "all", subjectId, hasParent: view.subjectId ? view.hasParent : true }, Boolean(view.subjectId));
  }

  function selectModule(moduleId, returnTo) {
    if (goingBack.current) return;
    window.history.replaceState({ ...window.history.state, lockInView: { ...view, returnTo } }, "");
    navigate({ tab: "all", subjectId: view.subjectId, moduleId, hasParent: true });
  }

  function selectTopic(topicId, topicReturnTo) {
    if (goingBack.current) return;
    if (topicReturnTo) {
      window.history.replaceState({ ...window.history.state, lockInView: { ...view, topicReturnTo } }, "");
    }
    // Previous and Next share a history entry so Back returns to the topic list.
    const replace = Boolean(view.topicId && !topicReturnTo);
    navigate({
      tab: "all", subjectId: view.subjectId, moduleId: view.moduleId, topicId,
      hasParent: replace ? view.hasParent : true,
    }, replace);
  }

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
              <nav className="flex flex-wrap items-center gap-4 pb-3 text-sm max-[400px]:gap-2">
                {["today", "all"].map((name) => (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={view.tab === name}
                    className={view.tab === name ? "font-bold underline" : "text-muted"}
                    onClick={() => { if (view.tab !== name || (name === "all" && view.subjectId)) navigate({ tab: name }); }}
                  >
                    {name === "today" ? "Today" : "All topics"}
                  </button>
                ))}
                <MilestoneProposals key={`proposals-${session.user.id}`} userId={session.user.id} />
                <LearningGoal key={session.user.id} userId={session.user.id} />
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
            ) : (
              <AllTopics
                key={session.user.id}
                userId={session.user.id}
                subjectId={view.subjectId}
                moduleId={view.moduleId}
                topicId={view.topicId}
                returnTo={view.returnTo}
                topicReturnTo={view.topicReturnTo}
                onSelectSubject={selectSubject}
                onSelectModule={selectModule}
                onSelectTopic={selectTopic}
                onBack={goUp}
              />
            )}
          </>
        )}
      </div>
    </>
  );
}

export default App;
