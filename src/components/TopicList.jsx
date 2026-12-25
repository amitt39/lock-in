import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { defaultRangeExtractor, useVirtualizer } from "@tanstack/react-virtual";
import { learningPrompt, roadmapDate, trackTitles } from "../../data/topics";
import Dashboard from "./Dashboard";
import useStudy from "../useStudy";
import { flushSync } from "react-dom";
import {
  ArrowRight,
  BookOpen,
  Brain,
  CodeXml,
  Check,
  ChevronDown,
  Copy,
  Eye,
  Layers,
  Repeat2,
  Sparkles,
  Wrench,
} from "lucide-react";

const ROW_HEIGHT = 41;
const DAY_HEIGHT = 32;
const depthDisplay = {
  L1: { label: "Awareness", icon: Eye },
  L2: { label: "Familiarity", icon: BookOpen },
  L3: { label: "Understanding", icon: Brain },
  L4: { label: "Proficiency", icon: Wrench },
  L5: { label: "Mastery", icon: Layers },
  new: { label: "Practice", icon: CodeXml },
  review: { label: "Review", icon: Repeat2 },
};
const SPREAD = 0.2;
const FOCUS = 0.25;
const OVERSCAN = 8;

function lensRadius(list) {
  return Math.min(list.clientHeight / 2, 260);
}

function lensShift(distance, radius) {
  const normalized = distance / (radius * (1 - SPREAD));
  const position = Math.max(-1, Math.min(1, normalized));
  return radius * SPREAD * Math.sin((position * Math.PI) / 2);
}

function topicTop(item) {
  return item.offsetTop + item.querySelector(".topic-row").offsetTop;
}

function revealPrompt(list, item) {
  const viewport = list.getBoundingClientRect();
  // The inner box has its full height even while the disclosure is opening.
  const prompt = item.querySelector(".topic-prompt").getBoundingClientRect();
  const edge = Math.min(viewport.height * 0.12, 72); // Match --edge-fade.
  const above = item.getBoundingClientRect().top - viewport.top - edge;
  const overflow = prompt.bottom - viewport.bottom + edge;

  // For long prompts, keep the title visible even at the lens's maximum shift.
  const limit = item.offsetTop - list.scrollTop - edge - lensRadius(list) * SPREAD;
  const delta = above < 0 ? above : Math.max(0, Math.min(overflow, limit));
  if (Math.abs(delta) < 1) return;

  list.scrollBy({
    top: delta,
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "instant"
      : "smooth",
  });
}

// Virtual offsets and ResizeObserver sizes keep scroll frames free of layout reads.
function useListLens(listRef, rows, plan, separatorIndex, measureWrappedRows) {
  const [sessionFocused, setSessionFocused] = useState(true);
  const [separatorFocused, setSeparatorFocused] = useState(true);
  const sessionRef = useRef(true);
  const separatorRef = useRef(true);
  const geometryRef = useRef({ positions: [], start: 0, end: 0 });
  const topicHeights = useRef(new WeakMap());
  const promptHeights = useRef(new WeakMap());
  const scheduleRef = useRef(() => {});
  const resizeObserver = useRef(null);
  const observedRef = useRef(new Set());

  useLayoutEffect(() => {
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.target.classList.contains("topic-row")) {
          topicHeights.current.set(entry.target, entry.contentRect.height);
        } else {
          promptHeights.current.set(entry.target, entry.contentRect.height);
        }
      }
      scheduleRef.current();
    });
    resizeObserver.current = observer;
    return () => {
      observer.disconnect();
      resizeObserver.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    const list = listRef.current;
    const observer = resizeObserver.current;
    if (!list || !observer) return;

    const mounted = new Map(
      Array.from(list.children, (item) => [Number(item.dataset.index), item]),
    );
    const nextObserved = new Set();
    const positions = rows.flatMap((virtualRow) => {
      const item = mounted.get(virtualRow.index);
      const topic = item?.querySelector(".topic-row");
      if (!item || !topic) return [];

      if (measureWrappedRows) {
        nextObserved.add(topic);
        if (!observedRef.current.has(topic)) observer.observe(topic);
      }
      const divider = item.firstElementChild?.classList.contains("topic-row")
        ? 0
        : DAY_HEIGHT;
      const height = measureWrappedRows
        ? topicHeights.current.get(topic) ?? ROW_HEIGHT
        : ROW_HEIGHT;
      const prompt = item.querySelector(".prompt-reveal");
      if (prompt) {
        nextObserved.add(prompt);
        if (!observedRef.current.has(prompt)) observer.observe(prompt);
      }

      return [
        {
          item,
          start: virtualRow.start,
          divider,
          topicHeight: height,
          y: virtualRow.start + divider + height / 2,
          inSession:
            item.hasAttribute("data-today") ||
            (virtualRow.index >= plan.first && virtualRow.index <= plan.last),
          separatorY:
            virtualRow.index === separatorIndex ? virtualRow.start + DAY_HEIGHT / 2 : null,
        },
      ];
    });

    const active = positions.find((row) => row.item.querySelector(".prompt-reveal"));
    const activePrompt = active?.item.querySelector(".prompt-reveal");
    const promptStart = active ? active.start + active.divider + active.topicHeight : 0;
    const end = promptStart + (promptHeights.current.get(activePrompt) ?? 0);
    geometryRef.current = { positions, start: promptStart, end };
    observedRef.current.forEach((element) => {
      if (!nextObserved.has(element)) observer.unobserve(element);
    });
    observedRef.current = nextObserved;
    scheduleRef.current();
  }, [listRef, rows, plan, separatorIndex, measureWrappedRows]);

  useLayoutEffect(() => {
    const list = listRef.current;
    let frame = 0;
    let startOpacity = -1;
    let endOpacity = -1;

    function draw() {
      frame = 0;
      const scrollTop = list.scrollTop;
      const center = scrollTop + list.clientHeight / 2;
      const radius = lensRadius(list);
      if (!radius) return;

      // The labels sit halfway through the empty space at either end.
      const remaining = list.scrollHeight - list.clientHeight - scrollTop;
      const nextStartOpacity = Math.max(0, 1 - scrollTop / radius);
      const nextEndOpacity = Math.max(0, 1 - remaining / radius);
      if (startOpacity !== nextStartOpacity) {
        startOpacity = nextStartOpacity;
        list.style.setProperty("--start-opacity", startOpacity);
      }
      if (endOpacity !== nextEndOpacity) {
        endOpacity = nextEndOpacity;
        list.style.setProperty("--end-opacity", endOpacity);
      }

      // The lens spreads topic rows. Remove the spread across the prompt
      // on either side of the center so the box keeps its natural spacing.
      const { positions, start, end } = geometryRef.current;
      const from = lensShift(start - center, radius);
      const to = lensShift(end - center, radius);
      const anchor = Math.max(from, Math.min(0, to));

      let sessionVisible = false;
      let separatorVisible = false;
      positions.forEach((row) => {
        const distance = row.y - center;
        const correction = anchor - (row.y < start ? from : to);
        const shift = lensShift(distance, radius) + correction;
        const visibleDistance = Math.abs(distance + shift) / radius;
        // A full-size center with a smoothstep falloff to the edge of the lens.
        const t = Math.min(1, Math.max(0, (visibleDistance - FOCUS) / (1 - FOCUS)));
        const focus = 1 - t * t * (3 - 2 * t);

        if (row.inSession && visibleDistance <= FOCUS) sessionVisible = true;
        if (row.separatorY !== null) {
          separatorVisible =
            Math.abs(row.separatorY + shift - center) <= radius * FOCUS ||
            (separatorIndex === 0 && scrollTop <= 1);
        }

        if (row.shift === shift && row.focus === focus) return;
        row.shift = shift;
        row.focus = focus;
        row.item.style.transform = `translateY(${shift}px)`;
        row.item.style.setProperty("--focus", focus);
      });
      if (sessionRef.current !== sessionVisible) {
        sessionRef.current = sessionVisible;
        setSessionFocused(sessionVisible);
      }
      if (separatorRef.current !== separatorVisible) {
        separatorRef.current = separatorVisible;
        setSeparatorFocused(separatorVisible);
      }
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(draw);
    }
    scheduleRef.current = schedule;
    function onScroll() {
      schedule();
    }

    draw();
    list.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      list.removeEventListener("scroll", onScroll);
      scheduleRef.current = () => {};
      cancelAnimationFrame(frame);
    };
  }, [listRef, separatorIndex]);
  return useMemo(
    () => ({ sessionFocused, separatorFocused }),
    [sessionFocused, separatorFocused],
  );
}

function DaySeparator({ day, todayDate }) {
  const date = roadmapDate(day.number);
  return (
    <div
      className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-2 text-[11px] text-muted tabular-nums max-[360px]:gap-1"
      title="Original curriculum order. Your daily objectives advance independently."
      style={{ height: DAY_HEIGHT }}
    >
      <span className="flex items-center gap-[inherit]">
        {date === todayDate && "Today · "}Day {day.number}
        <span className="h-px flex-1 bg-line" />
      </span>
      <span>{date}</span>
      <span className="flex items-center gap-[inherit]">
        <span className="h-px flex-1 bg-line" />
        {day.done} / {day.total}
      </span>
    </div>
  );
}

function TopicPrompt({ prompt, activePrompt, onToggleText, onJump }) {
  const [feedback, setFeedback] = useState("");
  const textId = `prompt-text-${activePrompt.id}`;
  const expanded = activePrompt.full;

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(""), 1800);
    return () => clearTimeout(timer);
  }, [feedback]);

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(prompt);
      setFeedback("Copied");
    } catch {
      setFeedback("Copy failed");
    }
  }

  return (
    <div className="topic-prompt my-1 me-2 ms-11.5 flex flex-col gap-1.5 rounded-lg border border-dotted border-line px-3 py-2 text-sm sm:px-4">
      <div className="flex flex-wrap items-center gap-x-2">
        <span className="flex items-center gap-2 font-medium">
          <Sparkles size={16} className="shrink-0 text-muted max-[360px]:hidden" />
          AI learning prompt
        </span>
        <button
          type="button"
          className="ms-auto flex min-h-8 items-center gap-1.5 text-xs font-medium hover:underline"
          onClick={copyPrompt}
        >
          {feedback === "Copied" ? <Check size={14} /> : <Copy size={14} />}
          <span aria-live="polite">
            {feedback || (
              <>
                Copy<span className="max-[400px]:sr-only"> prompt</span>
              </>
            )}
          </span>
        </button>
      </div>
      <div className="prompt-text leading-normal" data-expanded={expanded}>
        <p
          id={textId}
          className="min-h-0 overflow-clip whitespace-pre-wrap text-muted wrap-anywhere"
        >
          {prompt}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-x-2">
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={textId}
          className="flex min-h-8 items-center gap-1.5 text-xs font-medium hover:text-muted sm:text-sm"
          onClick={onToggleText}
        >
          {expanded ? "Collapse prompt" : "Expand prompt"}
          <ChevronDown
            size={16}
            className={`motion-safe:transition-transform ${expanded ? "rotate-180" : ""}`}
          />
        </button>
        {onJump && (
          <button
            type="button"
            className="ms-auto flex min-h-8 items-center gap-2 font-medium hover:text-muted"
            onClick={onJump}
          >
            Next incomplete <ArrowRight size={16} />
          </button>
        )}
      </div>
    </div>
  );
}

// Observe just the mounted titles. The available width also changes with the lens.
function observeTitle(viewport) {
  const title = viewport.firstElementChild;
  const observer = new ResizeObserver(() => {
    const width = title.offsetWidth;
    const overflow = width - viewport.clientWidth;
    viewport.toggleAttribute("data-overflow", overflow > 0);
    if (overflow > 0) {
      viewport.title = title.textContent;
      viewport.style.setProperty("--overflow", `${overflow}px`);
      viewport.style.setProperty("--marquee-duration", `${Math.max(4, width / 55)}s`);
    } else {
      viewport.removeAttribute("title");
    }
  });
  observer.observe(viewport);
  observer.observe(title);
  return () => observer.disconnect();
}

const TopicRow = memo(function TopicRow({
  topic,
  checked,
  limited,
  today,
  activePrompt,
  prompt,
  onCheck,
  onExpand,
  onToggleText,
  onJump,
}) {
  const { id, title, depth } = topic;
  const { label, icon: DepthIcon } = depthDisplay[depth ?? topic.type];
  const expanded = activePrompt !== null && !activePrompt.closing;

  return (
    <>
      <div className="topic-row flex">
        <label className="relative grid w-10 shrink-0 cursor-pointer place-items-center has-disabled:cursor-default">
          <input
            type="checkbox"
            aria-label={`Complete ${title}`}
            className="peer disabled:cursor-default disabled:opacity-40 size-[1.15em] cursor-pointer appearance-none rounded-[0.22em] border border-muted transition-colors checked:border-fg checked:bg-fg hover:border-fg"
            checked={checked}
            disabled={limited}
            title={
              limited ? "Daily goal met. The next one is available tomorrow." : undefined
            }
            onChange={() => onCheck(id)}
          />
          <Check
            size="0.88em"
            strokeWidth={3}
            className="pointer-events-none absolute hidden text-line peer-checked:block"
          />
        </label>
        <button
          type="button"
          id={`topic-${id}`}
          aria-expanded={expanded}
          aria-description={today ? "Current learning session" : undefined}
          className="topic-toggle group flex min-w-0 flex-1 items-center gap-2 ps-1.5 pe-2 text-start focus-visible:-outline-offset-2 sm:gap-3"
          onClick={(event) => onExpand(event, id)}
        >
          <span className="min-w-0 flex-1 overflow-clip">
            <span className="topic-name flex items-center gap-2 sm:gap-2.5">
              <span
                ref={observeTitle}
                className="title-window relative min-w-0 overflow-clip"
              >
                <span
                  className={`topic-title block font-medium underline-offset-4 ${checked ? "line-through" : "group-hover:underline"}`}
                >
                  {title}
                </span>
              </span>
              <span className="topic-category shrink-0 font-medium tracking-wide text-muted uppercase">
                {trackTitles[topic.track]}
              </span>
            </span>
          </span>
          <span className="relative flex items-center gap-2 capitalize sm:w-32">
            <span className="grid w-4 place-content-center">
              <DepthIcon size="1em" />
            </span>
            <span className="topic-depth max-sm:sr-only">{label}</span>
          </span>
          <span className="grid w-[1.0625rem] shrink-0 place-content-center">
            <ChevronDown
              size="1em"
              className={`motion-safe:transition-transform ${expanded ? "rotate-180" : ""}`}
            />
          </span>
        </button>
      </div>
      {activePrompt && (
        <div className="prompt-reveal" inert={!expanded}>
          <div className="min-h-0 overflow-hidden">
            <TopicPrompt
              prompt={prompt}
              activePrompt={activePrompt}
              onToggleText={onToggleText}
              onJump={onJump}
            />
          </div>
        </div>
      )}
    </>
  );
});

// Keep the open prompt mounted when it scrolls out of view. Its measured
// height and the state of the copy button must survive a trip across the list.
function useRoadmapWindow(listRef, items, days, activeIndex, initial) {
  const [space, setSpace] = useState({ start: 0, end: 0 });
  const edgeHeights = useRef({ first: ROW_HEIGHT, last: ROW_HEIGHT });
  const getItemKey = useCallback((index) => items[index].id, [items]);
  const rangeExtractor = useCallback(
    (range) => {
      const indexes = defaultRangeExtractor(range);
      if (activeIndex >= 0 && activeIndex < indexes[0]) indexes.unshift(activeIndex);
      if (activeIndex > indexes.at(-1)) indexes.push(activeIndex);
      return indexes;
    },
    [activeIndex],
  );

  // This hook owns mutable measurement caches. Keep it outside compiler memoization.
  // oxlint-disable-next-line react/incompatible-library
  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => listRef.current,
    estimateSize: (index) => ROW_HEIGHT + (days.has(index) ? DAY_HEIGHT : 0),
    getItemKey,
    rangeExtractor,
    overscan: OVERSCAN,
    initialOffset: () =>
      ((initial.first + initial.last) / 2) * ROW_HEIGHT + (initial.day - 1) * DAY_HEIGHT,
    paddingStart: space.start,
    paddingEnd: space.end,
  });
  const measureActiveRow = useCallback(
    (element) => {
      virtualizer.measureElement(element);
    },
    [virtualizer],
  );
  const rows = virtualizer.getVirtualItems();
  const hasStart = rows[0]?.index === 0;
  const hasEnd = rows.at(-1)?.index === items.length - 1;

  useLayoutEffect(() => {
    const list = listRef.current;
    const first = list.querySelector('[data-index="0"] .topic-row');
    const last = list.querySelector(`[data-index="${items.length - 1}"] .topic-row`);
    function resize() {
      // Keep measured boundary heights when wrapped titles scroll out of view.
      if (first) edgeHeights.current.first = first.offsetHeight;
      if (last) edgeHeights.current.last = last.offsetHeight;
      const start = Math.max(
        0,
        (list.clientHeight - edgeHeights.current.first) / 2 - DAY_HEIGHT,
      );
      const end = Math.max(0, (list.clientHeight - edgeHeights.current.last) / 2);
      setSpace((prev) =>
        prev.start === start && prev.end === end ? prev : { start, end },
      );
    }
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(list);
    if (first) observer.observe(first);
    if (last) observer.observe(last);
    return () => observer.disconnect();
  }, [listRef, items.length, hasStart, hasEnd]);

  // First seek by estimate, then center the actual measured session once.
  const ready = space.start > 0 && rows.length > 0;
  useLayoutEffect(() => {
    if (!ready) return;
    const list = listRef.current;
    const first = list.querySelector(`[data-index="${initial.first}"]`);
    const last = list.querySelector(`[data-index="${initial.last}"]`);
    if (!first || !last) return;

    function center() {
      list.scrollTop =
        (topicTop(first) + last.offsetTop + last.offsetHeight - list.clientHeight) / 2;
    }
    center();

    // Font swaps can rewrap rows above the session. Let their measurements
    // settle, but give up the initial alignment as soon as the user interacts.
    const controller = new AbortController();
    const cancel = () => controller.abort();
    for (const event of ["wheel", "pointerdown", "keydown", "touchstart"]) {
      list.addEventListener(event, cancel, { passive: true, signal: controller.signal });
    }
    document.fonts.ready.then(() => {
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (!controller.signal.aborted && first.isConnected && last.isConnected) center();
          cancel();
        }),
      );
    });
    return cancel;
  }, [listRef, initial, ready]);

  return { virtualizer, rows, space, measureActiveRow };
}

export default function TopicList() {
  const listRef = useRef(null);
  const {
    study,
    plan,
    day: localDay,
    saveFailed,
    toggleCompleted,
    onMinutes,
  } = useStudy();
  const { completed } = study;
  const { items, days, today, nextIndex, first, last } = plan;
  const [activePrompt, setActivePrompt] = useState(null);
  const measureWrappedRows = useMemo(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );
  const [initial] = useState(() => ({
    first,
    last,
    day: Array.from(days.values()).findLast((group) => group.start <= first).number,
  }));
  const activeIndex = useMemo(
    () => (activePrompt ? items.findIndex((item) => item.id === activePrompt.id) : -1),
    [items, activePrompt],
  );
  const prompt = useMemo(
    () => (activeIndex < 0 ? null : learningPrompt(items[activeIndex], completed)),
    [items, activeIndex, completed],
  );
  const { virtualizer, rows, space, measureActiveRow } = useRoadmapWindow(
    listRef,
    items,
    days,
    activeIndex,
    initial,
  );
  const separatorIndex = useMemo(() => {
    const day = Math.min(days.size, Math.max(1, localDay));
    return Array.from(days.keys())[day - 1];
  }, [days, localDay]);
  const focus = useListLens(
    listRef,
    rows,
    plan,
    separatorIndex,
    measureWrappedRows,
  );
  const canJump = nextIndex !== -1 && nextIndex !== activeIndex;

  const togglePrompt = useCallback(
    async (event, id) => {
      const list = listRef.current;
      const item = event.currentTarget.closest("li");
      const top = item.offsetTop - list.scrollTop;
      const closing = activePrompt?.id === id && !activePrompt.closing;
      if (activePrompt && activePrompt.id !== id && activeIndex >= 0) {
        if (!measureWrappedRows) {
          virtualizer.resizeItem(
            activeIndex,
            ROW_HEIGHT + (days.has(activeIndex) ? DAY_HEIGHT : 0),
          );
        }
      }
      const next = { id, closing, full: closing && activePrompt.full };
      flushSync(() => setActivePrompt(next));

      // Compensate for a closing prompt above this row before the next paint.
      list.scrollTop = item.offsetTop - top;
      if (!closing) {
        revealPrompt(list, item);
        return;
      }

      // A rapid reopen cancels the exit. Only unmount the prompt we closed.
      const transitions = item.querySelector(".prompt-reveal").getAnimations();
      await Promise.allSettled(transitions.map((transition) => transition.finished));
      setActivePrompt((current) => (current === next ? null : current));
    },
    [activeIndex, activePrompt, days, measureWrappedRows, virtualizer],
  );

  const togglePromptText = useCallback((event) => {
    const item = event.currentTarget.closest("li");
    const list = listRef.current;
    const next = { ...activePrompt, full: !activePrompt.full };
    if (next.full || item.getBoundingClientRect().top >= list.getBoundingClientRect().top) {
      setActivePrompt(next);
      return;
    }

    // When reading far down a long prompt, follow the shrinking text instead
    // of scrolling past the topic while its height changes.
    const text = item.querySelector(".prompt-text");
    const start = list.scrollTop;
    const height = text.offsetHeight;
    const limit = item.offsetTop - list.clientHeight / 2;
    flushSync(() => setActivePrompt(next));
    const [transition] = text.getAnimations();
    function followCollapse() {
      if (!text.isConnected || text.dataset.expanded === "true") return;
      list.scrollTop = Math.max(limit, start - height + text.offsetHeight);
      if (transition?.playState === "running") requestAnimationFrame(followCollapse);
    }
    followCollapse();
  }, [activePrompt]);

  const openTopic = useCallback((id) => {
    if (activePrompt && activePrompt.id !== id && activeIndex >= 0) {
      if (!measureWrappedRows) {
        virtualizer.resizeItem(
          activeIndex,
          ROW_HEIGHT + (days.has(activeIndex) ? DAY_HEIGHT : 0),
        );
      }
    }
    flushSync(() => setActivePrompt({ id, closing: false, full: false }));
    const button = document.getElementById(`topic-${id}`);
    button.focus({ preventScroll: true });
    const item = button.closest("li");
    const list = listRef.current;
    list.scrollTop = topicTop(item) + button.offsetHeight / 2 - list.clientHeight / 2;
  }, [activeIndex, activePrompt, days, measureWrappedRows, virtualizer]);

  const jumpToToday = useCallback((separator) => {
    const list = listRef.current;
    const index = separator ? separatorIndex : nextIndex;
    function destination() {
      // Exclude the height of an open prompt from the heading's midpoint.
      const item = virtualizer.measurementsCache[index];
      const heading = list.querySelector(`[data-index="${index}"] .topic-row`);
      const divider = days.has(index) ? DAY_HEIGHT : 0;
      const height = heading?.offsetHeight ?? item.size - divider;
      const top = item.start - list.clientHeight / 2;
      if (!separator) return top + divider + height / 2;

      // The divider moves with the topic directly below it in the lens.
      const gap = (DAY_HEIGHT + height) / 2;
      const shift = lensShift(gap, lensRadius(list));
      return top + DAY_HEIGHT / 2 + lensShift(gap - shift, lensRadius(list));
    }

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // Wrapped titles get their real height only when the target mounts.
      virtualizer.scrollToIndex(index, {
        align: "center",
        behavior: "instant",
        onSettled: (reached) => {
          if (reached) list.scrollTop = destination();
        },
      });
    } else {
      virtualizer.scrollToOffset(destination(), { behavior: "smooth" });
    }
  }, [days, nextIndex, separatorIndex, virtualizer]);

  const jumpToIncomplete = useCallback(() => {
    if (nextIndex >= 0) openTopic(items[nextIndex].id);
  }, [items, nextIndex, openTopic]);

  return (
    <main className="flex min-h-0 min-w-0 flex-col">
      <Dashboard
        study={study}
        plan={plan}
        day={localDay}
        daily={days.get(separatorIndex)}
        onMinutes={onMinutes}
        track={items[activeIndex]?.track}
        focus={focus}
        onJumpToday={jumpToToday}
      />
      {saveFailed && (
        <p role="alert" className="mb-3 text-sm">
          Progress could not be saved on this device.
        </p>
      )}
      <ol
        ref={listRef}
        onScrollCapture={({ currentTarget: list }) => {
          if (
            rows.at(-1)?.index !== items.length - 1 &&
            list.scrollHeight - list.clientHeight - list.scrollTop < 1
          ) {
            virtualizer.scrollToEnd();
          }
        }}
        data-start-label="IT ALL STARTS HERE"
        data-end-label="LOOK HOW FAR YOU'VE COME"
        style={{
          "--start-space": `${space.start}px`,
          "--end-space": `${space.end}px`,
          "--after-rows": `${virtualizer.getTotalSize() - (rows.at(-1)?.end ?? 0) - space.end}px`,
        }}
        className="topic-list relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-y-contain pr-2"
      >
        {rows.map((row, offset) => {
          const { index } = row;
          const topic = items[index];
          const day = days.get(index);
          const gap = row.start - (offset ? rows[offset - 1].end : space.start);
          const active = index === activeIndex;
          return (
            <li
              key={row.key}
              className="relative"
              ref={measureWrappedRows || active ? measureActiveRow : undefined}
              data-index={index}
              data-today={today.has(topic.id) || undefined}
              aria-posinset={index + 1}
              aria-setsize={items.length}
              style={{ marginTop: gap }}
            >
              {day && <DaySeparator day={day} todayDate={roadmapDate(localDay)} />}
              <TopicRow
                topic={topic}
                checked={completed.has(topic.id)}
                limited={
                  !completed.has(topic.id) &&
                  Boolean(
                    (topic.problemId && plan.problemDone) ||
                    (topic.track === "ai" && plan.aiDone),
                  )
                }
                today={today.has(topic.id)}
                activePrompt={active ? activePrompt : null}
                prompt={active ? prompt : null}
                onCheck={toggleCompleted}
                onExpand={togglePrompt}
                onToggleText={active ? togglePromptText : null}
                onJump={active && canJump ? jumpToIncomplete : null}
              />
            </li>
          );
        })}
      </ol>
    </main>
  );
}
