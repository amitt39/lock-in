import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Boxes, ChevronRight, Database, MonitorCog, Network } from "lucide-react";
import { priorityLabels } from "../topicPriorities";
import GradualBlur from "./GradualBlur";
import { Skeleton } from "./LoadingSkeleton";
import styles from "./TopicTree.module.css";

const nestedIcons = { Boxes, Database, MonitorCog, Network };

function PriorityBadge({ priority }) {
  return (
    <span className={styles.priorityBadge} data-priority={priority}>
      {priorityLabels[priority]}
    </span>
  );
}

function SubjectViewport({ scrollRef, expanded, children }) {
  const viewportRef = useRef(null);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const scroller = scrollRef.current;
    const panel = viewport.parentElement;

    function measureViewport() {
      // Keep the overlay off the scrollbar, including platforms with overlay scrollbars.
      const scrollbarWidth = scroller.offsetWidth - scroller.clientWidth || 8;
      viewport.style.setProperty("--scrollbar-width", `${scrollbarWidth}px`);
      const opening = panel.getAnimations().some(
        (animation) => animation.transitionProperty === "grid-template-rows",
      );
      const overflows = scroller.scrollHeight - scroller.clientHeight > 1;
      viewport.toggleAttribute("data-blur-ready", !opening && overflows);
    }

    function onPanelTransition(event) {
      if (event.target === panel && event.propertyName === "grid-template-rows") measureViewport();
    }

    measureViewport();
    const observer = new ResizeObserver(measureViewport);
    observer.observe(scroller);
    observer.observe(scroller.firstElementChild);
    panel.addEventListener("transitionend", onPanelTransition);
    panel.addEventListener("transitioncancel", onPanelTransition);

    return () => {
      observer.disconnect();
      panel.removeEventListener("transitionend", onPanelTransition);
      panel.removeEventListener("transitioncancel", onPanelTransition);
    };
  }, [expanded, scrollRef]);

  return (
    <div className={styles.subjectViewport} ref={viewportRef}>
      <div className={styles.subjectBranch} ref={scrollRef}>
        {children}
      </div>
      {expanded && ["top", "bottom"].map((position) => (
        <GradualBlur
          key={position}
          position={position}
          height="min(2rem, 50%)"
          strength={1.6}
          tint="color-mix(in srgb, var(--bg) 78%, transparent)"
          container={scrollRef}
          autoHide
          duration="var(--subject-blur-duration, 0.3s)"
          zIndex={1}
          className={styles.subjectBlur}
          style={{ right: "var(--scrollbar-width, 0px)" }}
        />
      ))}
    </div>
  );
}

function TopicNode({ node, subjectIcon, completed, saving, onSetDone, openPath, setOpenPath, topicIds }) {
  const panelId = useId();
  const panelRef = useRef(null);
  const subjectScrollRef = useRef(null);
  const [retainBranch, setRetainBranch] = useState(false);
  const isSubject = topicIds !== undefined;
  const nestedIcon = Object.hasOwn(nestedIcons, node.icon) ? nestedIcons[node.icon] : null;
  const Icon = isSubject ? subjectIcon : nestedIcon;
  const topics = node.topics ?? [];
  // Subjects remain collapsible even before their curriculum is added.
  const expandable = isSubject || topics.length > 0;
  const expanded = expandable && openPath[0] === node.id;
  const showBranch = topics.length > 0 && (expanded || retainBranch);
  if (expanded && showBranch && !retainBranch) setRetainBranch(true);

  useLayoutEffect(() => {
    if (expanded || !retainBranch) return;

    // Keep the closing panel's content available until its height transition ends.
    const transitions = panelRef.current?.getAnimations() ?? [];
    let cancelled = false;
    Promise.allSettled(transitions.map((transition) => transition.finished)).then(() => {
      if (!cancelled) setRetainBranch(false);
    });
    return () => { cancelled = true; };
  }, [expanded, retainBranch]);

  const Row = expandable ? "button" : "div";
  const buttonProps = expandable
    ? {
        type: "button",
        "aria-expanded": expanded,
        "aria-controls": panelId,
        onClick: () => {
          if (!expanded && subjectScrollRef.current) {
            subjectScrollRef.current.scrollTop = 0;
          }
          setOpenPath(expanded ? [] : [node.id]);
        },
      }
    : {};

  const branch = showBranch && (
    <TopicList
      nodes={topics}
      completed={completed}
      saving={saving}
      onSetDone={onSetDone}
      openPath={expanded ? openPath.slice(1) : []}
      setOpenPath={(path) => setOpenPath([node.id, ...path])}
    />
  );

  return (
    <li className={isSubject ? `${styles.subject} border-b border-line` : styles.node}>
      <div className={styles.rowSlot}>
        <Row
          {...buttonProps}
          className={`${styles.row} flex w-full items-center gap-2 py-2 ${isSubject ? "font-bold" : ""}`}
        >
          {Icon && (
            <Icon
              aria-hidden="true"
              size={isSubject ? 18 : 16}
              strokeWidth={1.5}
              className="shrink-0 text-muted"
            />
          )}
          <span className="min-w-0 flex-1 wrap-anywhere">{node.title}</span>
          {isSubject && (
            <span className="grid shrink-0 items-center text-right text-xs text-muted tabular-nums">
              <span aria-hidden="true" className="invisible col-start-1 row-start-1">
                {topicIds.length} / {topicIds.length}
              </span>
              {completed === null ? (
                <Skeleton className="col-start-1 row-start-1 h-2.5 w-full" />
              ) : (
                <span className="col-start-1 row-start-1">
                  {topicIds.filter((id) => completed.has(id)).length} / {topicIds.length}
                </span>
              )}
            </span>
          )}
          {expandable && (
            <ChevronRight aria-hidden="true" size={16} strokeWidth={1.5} className={styles.chevron} />
          )}
          {!expandable && Object.hasOwn(priorityLabels, node.priority) && (
            <PriorityBadge priority={node.priority} />
          )}
          {!expandable && node.recurrence === "daily" && (
            <span className="shrink-0 text-xs text-muted">On Today</span>
          )}
          {!expandable && node.recurrence !== "daily" && (
            completed === null ? (
              <Skeleton className="size-4 shrink-0" />
            ) : (
              <input
                type="checkbox"
                aria-label={`Completed: ${node.title}`}
                checked={completed.has(node.id)}
                disabled={saving.has(node.id)}
                onChange={(event) => onSetDone(node, event.target.checked)}
                className="size-4 shrink-0 cursor-pointer disabled:cursor-wait"
              />
            )
          )}
        </Row>
      </div>
      {expandable && (
        <div
          id={panelId}
          ref={panelRef}
          className={styles.panel}
          data-expanded={expanded}
          aria-hidden={!expanded}
          inert={!expanded}
        >
          {isSubject && branch
            ? <SubjectViewport scrollRef={subjectScrollRef} expanded={expanded}>{branch}</SubjectViewport>
            : branch}
        </div>
      )}
    </li>
  );
}

function TopicList({ nodes, openPath, setOpenPath, icons, completed, saving, onSetDone, topicIdsBySubject }) {
  return (
    <ul className={topicIdsBySubject ? styles.tree : styles.branch} role="list">
      {nodes.map((node) => (
        <TopicNode
          key={node.id}
          node={node}
          subjectIcon={icons?.[node.id]}
          completed={completed}
          saving={saving}
          onSetDone={onSetDone}
          topicIds={topicIdsBySubject?.get(node.id)}
          openPath={openPath}
          setOpenPath={setOpenPath}
        />
      ))}
    </ul>
  );
}

function collectLeafIds(nodes, ids = []) {
  for (const node of nodes) {
    if (node.topics?.length) collectLeafIds(node.topics, ids);
    else if (node.recurrence !== "daily") ids.push(node.id);
  }
  return ids;
}

export default function TopicTree({ subjects, icons, completed, saving, onSetDone }) {
  const [openPath, setOpenPath] = useState([]);
  const topicIdsBySubject = useMemo(
    () => new Map(subjects.map((subject) => [subject.id, collectLeafIds(subject.topics ?? [])])),
    [subjects],
  );

  return (
    <TopicList
      nodes={subjects}
      icons={icons}
      completed={completed}
      saving={saving}
      onSetDone={onSetDone}
      topicIdsBySubject={topicIdsBySubject}
      openPath={openPath}
      setOpenPath={setOpenPath}
    />
  );
}
