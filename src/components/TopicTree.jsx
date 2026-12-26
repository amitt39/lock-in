import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Boxes, ChevronRight, Database, MonitorCog, Network } from "lucide-react";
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

function BranchViewport({ scrollRef, expanded, children }) {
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
    <div className={styles.branchViewport} ref={viewportRef}>
      <div className={styles.branchScroll} ref={scrollRef} data-topic-scroll>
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
          duration="var(--branch-blur-duration, 0.3s)"
          zIndex={1}
          className={styles.branchBlur}
          style={{ right: "var(--scrollbar-width, 0px)" }}
        />
      ))}
    </div>
  );
}

function TopicNode({ node, subjectIcon, completed, saving, onSetDone, openPath, setOpenPath, topicIds, onSelectSubject, onOpenModule, containBranch }) {
  const panelId = useId();
  const panelRef = useRef(null);
  const branchScrollRef = useRef(null);
  const [retainBranch, setRetainBranch] = useState(false);
  const isSubject = topicIds !== undefined;
  const nestedIcon = Object.hasOwn(nestedIcons, node.icon) ? nestedIcons[node.icon] : null;
  const Icon = isSubject ? subjectIcon : nestedIcon;
  const topics = node.topics ?? [];
  const isModule = !isSubject && Boolean(onOpenModule) && topics.length > 0;
  // Subjects remain collapsible even before their curriculum is added.
  const expandable = !isModule && (isSubject || topics.length > 0);
  const hasChildren = expandable || isModule;
  const bounded = isSubject || (containBranch && expandable);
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

  const Row = hasChildren ? "button" : "div";
  const buttonProps = hasChildren
    ? {
        type: "button",
        "aria-expanded": expandable ? expanded : undefined,
        "aria-controls": expandable ? panelId : undefined,
        onClick: (event) => {
          if (isModule) {
            onOpenModule(node, event.currentTarget);
            return;
          }
          if (isSubject) {
            if (!expanded && branchScrollRef.current) branchScrollRef.current.scrollTop = 0;
            onSelectSubject(node.id);
            return;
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
      setOpenPath={setOpenPath && ((path) => setOpenPath([node.id, ...path]))}
      onOpenModule={isSubject ? onOpenModule : undefined}
    />
  );

  return (
    <li className={`${isSubject ? "border-b border-line" : styles.node} ${bounded ? styles.bounded : ""}`}>
      <div className={styles.rowSlot}>
        <Row
          {...buttonProps}
          data-module-id={isModule ? node.id : undefined}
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
          {hasChildren && (
            <ChevronRight aria-hidden="true" size={16} strokeWidth={1.5} className={styles.chevron} />
          )}
          {!hasChildren && Object.hasOwn(priorityLabels, node.priority) && (
            <PriorityBadge priority={node.priority} />
          )}
          {!hasChildren && node.recurrence === "daily" && (
            <span className="shrink-0 text-xs text-muted">On Today</span>
          )}
          {!hasChildren && node.recurrence !== "daily" && (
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
          {bounded && branch
            ? <BranchViewport scrollRef={branchScrollRef} expanded={expanded}>{branch}</BranchViewport>
            : branch}
        </div>
      )}
    </li>
  );
}

function TopicList({ nodes, openPath, setOpenPath, icons, completed, saving, onSetDone, topicIdsBySubject, onSelectSubject, onOpenModule, containBranches, listRef, hidden, className = styles.branch }) {
  return (
    <ul ref={listRef} hidden={hidden} className={className} role="list">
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
          onSelectSubject={onSelectSubject}
          onOpenModule={onOpenModule}
          containBranch={containBranches}
        />
      ))}
    </ul>
  );
}

function FocusedModule({ subject, module, completed, saving, onSetDone, onBack }) {
  const titleId = useId();
  const titleRef = useRef(null);
  const [openPath, setOpenPath] = useState([]);

  useLayoutEffect(() => {
    titleRef.current.focus({ preventScroll: true });
  }, []);

  return (
    <section aria-labelledby={titleId} className="flex min-h-0 flex-1 flex-col pt-3">
      <button type="button" onClick={onBack} className="mb-3 inline-flex min-h-9 shrink-0 items-center gap-2 self-start rounded-sm text-left text-sm hover:underline">
        <ArrowLeft size={16} className="shrink-0" aria-hidden="true" />
        Back to {subject.title}
      </button>
      <h1 id={titleId} ref={titleRef} tabIndex={-1} className="mb-4 shrink-0 text-xl font-semibold focus:outline-none">
        {module.title}
      </h1>
      <TopicList
        className={styles.focusedTree}
        nodes={module.topics}
        completed={completed}
        saving={saving}
        onSetDone={onSetDone}
        openPath={openPath}
        setOpenPath={setOpenPath}
        containBranches
      />
    </section>
  );
}

function collectLeafIds(nodes, ids = []) {
  for (const node of nodes) {
    if (node.topics?.length) collectLeafIds(node.topics, ids);
    else if (node.recurrence !== "daily") ids.push(node.id);
  }
  return ids;
}

export default function TopicTree({ subjects, icons, completed, saving, onSetDone, subjectId, moduleId, returnTo, onSelectSubject, onSelectModule, onBack }) {
  const subject = subjects.find((item) => item.id === subjectId);
  const module = subject?.topics?.find((item) => item.id === moduleId);
  const overviewRef = useRef(null);
  const topicIdsBySubject = useMemo(
    () => new Map(subjects.map((subject) => [subject.id, collectLeafIds(subject.topics ?? [])])),
    [subjects],
  );

  function openModule(module, row) {
    const subjectScroll = row.closest("[data-topic-scroll]");
    onSelectModule(module.id, {
      moduleId: module.id,
      subjectTop: subjectScroll.scrollTop,
      overviewTop: overviewRef.current.scrollTop,
    });
  }

  useLayoutEffect(() => {
    if (module || !returnTo) return;

    const { moduleId, subjectTop, overviewTop } = returnTo;
    const row = overviewRef.current.querySelector(`[data-module-id="${CSS.escape(moduleId)}"]`);
    if (!row) return;
    overviewRef.current.scrollTop = overviewTop;
    row.closest("[data-topic-scroll]").scrollTop = subjectTop;
    row.focus({ preventScroll: true });
  }, [module, returnTo]);

  return (
    <>
      {/* Keep the overview mounted so its expanded branch and rows survive the focused view. */}
      <TopicList
        listRef={overviewRef}
        hidden={Boolean(module)}
        className={styles.tree}
        nodes={subjects}
        icons={icons}
        completed={completed}
        saving={saving}
        onSetDone={onSetDone}
        topicIdsBySubject={topicIdsBySubject}
        openPath={subject ? [subject.id] : []}
        onSelectSubject={onSelectSubject}
        onOpenModule={openModule}
      />
      {module && (
        <FocusedModule
          subject={subject}
          module={module}
          completed={completed}
          saving={saving}
          onSetDone={onSetDone}
          onBack={onBack}
        />
      )}
    </>
  );
}
