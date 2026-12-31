import { studyTopicsById } from "../../data/syllabus.js";
import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Boxes, ChevronRight, Database, MonitorCog, Network } from "lucide-react";
import { followTopicLink, moduleTopicEntries, topicViewHash } from "../learning/topicNavigation";
import { priorityLabels } from "../topicPriorities";
import GradualBlur from "./GradualBlur";
import { Skeleton } from "./LoadingSkeleton";
import TopicLearningGuide from "./TopicLearningGuide";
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

function TopicNode({ node, subjectIcon, completed, saving, onSetDone, expandedSubjectId, topicIds, onSelectSubject, onOpenModule, topicNavigation }) {
  const panelId = useId();
  const panelRef = useRef(null);
  const branchScrollRef = useRef(null);
  const [retainBranch, setRetainBranch] = useState(false);
  const isSubject = topicIds !== undefined;
  const nestedIcon = Object.hasOwn(nestedIcons, node.icon) ? nestedIcons[node.icon] : null;
  const Icon = isSubject ? subjectIcon : nestedIcon;
  const topics = node.topics ?? [];
  const isModule = !isSubject && Boolean(onOpenModule);
  const topicGroup = Boolean(topicNavigation && topics.length > 0);
  const hasChildren = isSubject || isModule || topicGroup;
  const expanded = isSubject && expandedSubjectId === node.id;
  const showBranch = isSubject && topics.length > 0 && (expanded || retainBranch);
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

  function follow(event) {
    const link = event.currentTarget;
    followTopicLink(event, () => topicNavigation.open(node.id, link));
  }

  const Row = topicGroup ? "a" : (isSubject || isModule) ? "button" : "div";
  const rowProps = topicGroup ? {
    "data-topic-id": node.id,
    href: topicNavigation.href(node.id),
    onClick: follow,
  } : isSubject || isModule ? {
    type: "button",
    "aria-expanded": isSubject ? expanded : undefined,
    "aria-controls": isSubject ? panelId : undefined,
    onClick: (event) => {
      if (isModule) {
        onOpenModule(node, event.currentTarget);
      } else {
        if (!expanded && branchScrollRef.current) branchScrollRef.current.scrollTop = 0;
        onSelectSubject(node.id);
      }
    },
  } : {};

  const branch = showBranch && (
    <TopicList
      nodes={topics}
      completed={completed}
      saving={saving}
      onSetDone={onSetDone}
      onOpenModule={onOpenModule}
    />
  );

  return (
    <li className={isSubject ? styles.bounded + " border-b border-line" : styles.node}>
      <div className={styles.rowSlot}>
        <Row
          {...rowProps}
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
          {!hasChildren && topicNavigation ? (
            <a
              data-topic-id={node.id}
              href={topicNavigation.href(node.id)}
              onClick={follow}
              className="flex min-h-7 min-w-0 flex-1 items-center justify-between gap-2 underline-offset-4 hover:underline focus-visible:underline"
            >
              <span className="min-w-0 wrap-anywhere">{node.title}</span>
              <ChevronRight size={14} strokeWidth={1.5} aria-hidden="true" className="shrink-0 text-muted" />
            </a>
          ) : <span className="min-w-0 flex-1 wrap-anywhere">{node.title}</span>}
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
      {isSubject && (
        <div
          id={panelId}
          ref={panelRef}
          className={styles.panel}
          data-expanded={expanded}
          aria-hidden={!expanded}
          inert={!expanded}
        >
          {branch && <BranchViewport scrollRef={branchScrollRef} expanded={expanded}>{branch}</BranchViewport>}
        </div>
      )}
    </li>
  );
}

function TopicList({ nodes, expandedSubjectId, icons, completed, saving, onSetDone, topicIdsBySubject, onSelectSubject, onOpenModule, topicNavigation, listRef, hidden, beforeSections, afterSections, className = styles.branch }) {
  return (
    <ul ref={listRef} hidden={hidden} className={className} role="list">
      {beforeSections}
      {nodes.map((node) => (
        <TopicNode
          key={node.id}
          node={node}
          subjectIcon={icons?.[node.id]}
          completed={completed}
          saving={saving}
          onSetDone={onSetDone}
          topicIds={topicIdsBySubject?.get(node.id)}
          expandedSubjectId={expandedSubjectId}
          onSelectSubject={onSelectSubject}
          onOpenModule={onOpenModule}
          topicNavigation={topicNavigation}
        />
      ))}
      {afterSections}
    </ul>
  );
}

function TopicIndexPage({ node, parentTitle, completed, saving, onSetDone, topicReturnTo, topicHref, onSelectTopic, onBack }) {
  const titleId = useId();
  const titleRef = useRef(null);
  const listRef = useRef(null);

  useLayoutEffect(() => {
    const link = topicReturnTo && listRef.current.querySelector(
      '[data-topic-id="' + CSS.escape(topicReturnTo.topicId) + '"]',
    );
    if (link) {
      listRef.current.scrollTop = topicReturnTo.scrollTop;
      link.focus({ preventScroll: true });
    } else {
      titleRef.current.focus({ preventScroll: true });
    }
  }, [topicReturnTo]);

  function openTopic(topicId) {
    onSelectTopic(topicId, { topicId, scrollTop: listRef.current.scrollTop });
  }

  return (
    <section aria-labelledby={titleId} className="flex min-h-0 min-w-0 flex-1 flex-col pt-3">
      <button type="button" onClick={onBack} className="mb-3 inline-flex min-h-11 shrink-0 items-center gap-2 self-start rounded-sm text-left text-sm hover:underline">
        <ArrowLeft size={16} className="shrink-0" aria-hidden="true" />
        <span className="min-w-0 wrap-anywhere">Back to {parentTitle}</span>
      </button>
      <h1 id={titleId} ref={titleRef} tabIndex={-1} className="mb-4 shrink-0 text-xl font-semibold wrap-anywhere focus:outline-none">
        {node.title}
      </h1>
      <TopicList
        listRef={listRef}
        className={styles.focusedTree}
        nodes={node.topics}
        completed={completed}
        saving={saving}
        onSetDone={onSetDone}
        topicNavigation={{ href: topicHref, open: openTopic }}
      />
    </section>
  );
}

function TopicDetail({ entry, previous, next, subject, parentTitle, completed, saving, onSetDone, topicHref, onSelectTopic, onBack }) {
  const { node, groups } = entry;
  const titleId = useId();
  const titleRef = useRef(null);

  useLayoutEffect(() => {
    titleRef.current.focus({ preventScroll: true });
  }, []);

  return (
    <section aria-labelledby={titleId} className={styles.topicPage}>
      <button type="button" onClick={onBack}
        className="inline-flex min-h-11 items-center gap-2 rounded-sm text-left text-sm text-muted hover:text-fg hover:underline">
        <ArrowLeft size={16} className="shrink-0" aria-hidden="true" />
        <span className="min-w-0 wrap-anywhere">Back to {parentTitle}</span>
      </button>
      <header className="mt-3 min-w-0 border-b border-line pb-5">
        <p className="text-sm text-muted wrap-anywhere">{[subject.title, ...groups].join(" / ")}</p>
        <h1 id={titleId} ref={titleRef} tabIndex={-1}
          className="mt-2 text-2xl leading-tight font-semibold wrap-anywhere focus:outline-none">
          {node.title}
        </h1>
        {Object.hasOwn(priorityLabels, node.priority) && (
          <div className="mt-3"><PriorityBadge priority={node.priority} /></div>
        )}
      </header>
      {node.recurrence === "daily" ? <p className="py-5 text-sm text-muted">Assigned on Today</p> : (
        <div className="py-4">
          {completed === null ? <Skeleton className="h-6 w-36" /> : (
            <label className="inline-flex min-h-11 items-center gap-3 text-sm">
              <input type="checkbox" className="size-5 shrink-0 cursor-pointer disabled:cursor-wait"
                checked={completed.has(node.id)} disabled={saving.has(node.id)}
                onChange={(event) => onSetDone(node, event.target.checked)} />
              {completed.has(node.id) ? "Completed" : "Mark as complete"}
            </label>
          )}
        </div>
      )}
      {node.later && <p className="pb-4 text-sm text-muted">Available on Today and Fetch more after the Shipping build is complete.</p>}
      {node.build && (
        <details className="pb-4 text-sm">
          <summary className="cursor-pointer font-medium">Prerequisites</summary>
          <ul className="mt-2 list-disc space-y-1 ps-5 text-muted">
            {node.prerequisites.map((id) => <li key={id}>{studyTopicsById.get(id)?.title}</li>)}
          </ul>
        </details>
      )}
      <TopicLearningGuide topic={node} className="min-w-0 pb-4" />
      {(previous || next) && (
        <nav aria-label="Topic navigation" className={styles.topicNavigation}>
          {[previous, next].map((neighbor, index) => {
            if (!neighbor) return null;
            const direction = index ? "Next topic" : "Previous topic";
            const Arrow = index ? ArrowRight : ArrowLeft;
            return (
              <a key={neighbor.node.id} href={topicHref(neighbor.node.id)}
                className={styles.topicNavLink} rel={index ? "next" : "prev"}
                onClick={(event) => followTopicLink(event, () => onSelectTopic(neighbor.node.id))}>
                <Arrow size={16} className="shrink-0 text-muted" aria-hidden="true" />
                <span className="grid min-w-0 gap-1">
                  <span className="text-xs text-muted">{direction}</span>
                  <span className="wrap-anywhere">{neighbor.node.title}</span>
                </span>
              </a>
            );
          })}
        </nav>
      )}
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

export default function TopicTree({ subjects, icons, completed, saving, onSetDone, subjectId, moduleId, topicId, returnTo, topicReturnTo, onSelectSubject, onSelectModule, onSelectTopic, onBack, beforeSections, afterSections }) {
  const subject = subjects.find((item) => item.id === subjectId);
  const module = subject?.topics?.find((item) => item.id === moduleId);
  const entries = useMemo(() => module ? moduleTopicEntries(module) : [], [module]);
  const selectedTopic = entries.find(({ node }) => node.id === topicId);
  const group = selectedTopic?.node.topics?.length ? selectedTopic : null;
  const leaf = group ? null : selectedTopic;
  const siblings = leaf ? entries.filter(({ node, parent }) => !node.topics?.length && parent === leaf.parent) : [];
  const siblingIndex = siblings.indexOf(leaf);
  const topicHref = (id) => topicViewHash({ tab: "all", subjectId, moduleId, topicId: id });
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
        expandedSubjectId={subject?.id}
        onSelectSubject={onSelectSubject}
        onOpenModule={openModule}
        beforeSections={beforeSections}
        afterSections={afterSections}
      />
      {module && !leaf && (
        <TopicIndexPage
          key={group?.node.id ?? module.id}
          node={group?.node ?? module}
          parentTitle={group ? (group.parent ?? module).title : subject.title}
          topicReturnTo={topicReturnTo}
          topicHref={topicHref}
          onSelectTopic={onSelectTopic}
          completed={completed}
          saving={saving}
          onSetDone={onSetDone}
          onBack={() => onBack(group?.parent?.id)}
        />
      )}
      {leaf && (
        <TopicDetail
          key={leaf.node.id}
          entry={leaf}
          previous={siblings[siblingIndex - 1]}
          next={siblings[siblingIndex + 1]}
          subject={subject}
          parentTitle={(leaf.parent ?? module).title}
          completed={completed}
          saving={saving}
          onSetDone={onSetDone}
          topicHref={topicHref}
          onSelectTopic={onSelectTopic}
          onBack={() => onBack(leaf.parent?.id)}
        />
      )}
    </>
  );
}
