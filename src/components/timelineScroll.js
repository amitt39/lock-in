export function scrollToTimelineDay(timeline, day, behavior = "auto") {
  const headerHeight = parseFloat(getComputedStyle(timeline).paddingTop) || 0;
  const top = timeline.scrollTop + day.getBoundingClientRect().top
    - timeline.getBoundingClientRect().top - headerHeight - 24;

  timeline.scrollTo({ top, behavior });
}
