import { useEffect, useMemo, useState } from "react";
import { Check, ChevronDown, LocateFixed, Pause, Pencil, Play, X } from "lucide-react";
import { roadmapDate, trackTitles } from "../../data/topics";
import {
  dailyTime,
  estimates,
  forecast,
  goals,
  loggedTime,
  minimum,
} from "../../data/scheduler";

function TrackName({ track }) {
  return track === "complementary" ? (
    <>
      <span className="sm:hidden">Extra</span>
      <span className="max-sm:hidden">Complementary</span>
    </>
  ) : (
    trackTitles[track]
  );
}
const selectMinutes = (input) => input?.select();
const count = (n) => n.toLocaleString("en-US");
const duration = (days) => `${count(days)} ${days === 1 ? "day" : "days"}`;
const hours = (minutes) => `${count(Math.ceil(minutes / 60))} h`;

function clock(seconds) {
  const mins = Math.floor(seconds / 60);
  return `${mins}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}

function DailyProgress({ day, credited, onJump }) {
  const percent = (credited / minimum) * 100;
  function segment(fill) {
    return (
      <span className="h-0.5 flex-1 bg-line">
        <span
          className="block h-full bg-muted motion-safe:transition-[width]"
          style={{ width: `${fill}%` }}
        />
      </span>
    );
  }
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 py-2 max-[400px]:gap-1 sm:gap-4">
      <span className="flex items-center gap-[inherit]">
        <span className="flex items-center whitespace-nowrap">
          {onJump ? (
            <button
              type="button"
              className="-my-1 flex items-center gap-1 py-1 text-[11px] text-muted hover:text-fg"
              onClick={onJump}
            >
              <LocateFixed size={13} aria-hidden="true" />
              Jump to today
            </button>
          ) : (
            "Today"
          )}
          {day > 0 && (
            <span className={onJump ? "max-[480px]:hidden" : undefined}>
              &nbsp;· Day {day}
            </span>
          )}
        </span>
        {segment(Math.min(100, percent * 2))}
      </span>
      <span>{roadmapDate(day)}</span>
      <span
        role="progressbar"
        aria-label="Daily minimum in minutes"
        aria-valuemin={0}
        aria-valuemax={minimum}
        aria-valuenow={credited}
        title={`${goals.fullstack} minutes of full-stack, ${goals.dsa} of DSA and ${goals.ai} of AI. Extra time counts toward your study total.`}
        className="flex items-center gap-[inherit]"
      >
        {segment(Math.max(0, percent * 2 - 100))}
        {credited} / {minimum} min
      </span>
    </div>
  );
}

function Objective({ item, prefix, onOpen, done }) {
  if (!item) return <span>Queue complete</span>;
  return (
    <button
      type="button"
      className="flex min-w-0 max-w-full items-center gap-1.5 text-start hover:underline"
      onClick={() => onOpen(item.id)}
      title={item.title}
    >
      {done && <Check size={13} className="shrink-0" />}
      {prefix && <span className="shrink-0">{prefix}</span>}
      <span className={`truncate ${done ? "line-through" : "text-fg"}`}>{item.title}</span>
    </button>
  );
}

function Objectives({ plan, time, timer, onTimer, onMinutes, onOpen }) {
  const [edit, setEdit] = useState(null);
  const { objectives, aiDone, problemDone, blocked } = plan;
  return (
    <div className="grid gap-y-0.5 pb-1">
      {Object.entries(goals).map(([track, goal]) => {
        const seconds = time[track] ?? 0;
        const running = timer?.track === track;
        const name = trackTitles[track];
        const problem = track === "dsa";
        const finished = problem ? problemDone : track === "ai" && aiDone;
        const item = finished || (problem ? objectives.problem : objectives[track]);
        return (
          <div
            key={track}
            className="grid min-h-8 grid-cols-[4rem_minmax(0,1fr)_auto] items-center gap-1 sm:grid-cols-[6rem_minmax(0,1fr)_auto] sm:gap-3"
          >
            <span title={name}>
              <TrackName track={track} />
            </span>
            {edit === track ? (
              <form
                className="col-span-2 flex items-center gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  onMinutes(track, event.currentTarget.elements.minutes.valueAsNumber);
                  setEdit(null);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Escape") setEdit(null);
                }}
              >
                <input
                  type="number"
                  name="minutes"
                  min="0"
                  max="1440"
                  required
                  aria-label={`${name} minutes today`}
                  className="w-16 border-b border-line bg-transparent py-1 text-fg"
                  defaultValue={Math.floor(seconds / 60)}
                  ref={selectMinutes}
                />
                <span>min today</span>
                <button type="submit" className="ms-auto py-1 text-fg hover:underline">
                  Save
                </button>
                <button
                  type="button"
                  className="p-1"
                  aria-label="Cancel editing time"
                  onClick={() => setEdit(null)}
                >
                  <X size={14} />
                </button>
              </form>
            ) : (
              <>
                <div className="min-w-0 space-y-1 py-1">
                  {blocked.has(track) ? (
                    <span>Awaiting prerequisites</span>
                  ) : (
                    <Objective
                      item={item}
                      onOpen={onOpen}
                      done={!!finished}
                      prefix={
                        finished
                          ? "Done"
                          : problem && item?.type === "review"
                            ? "Review"
                            : null
                      }
                    />
                  )}
                  {problem && objectives.dsa && (
                    <Objective item={objectives.dsa} onOpen={onOpen} prefix="Concept" />
                  )}
                </div>
                <div className="flex items-center">
                  <button
                    type="button"
                    onClick={() => setEdit(track)}
                    aria-label={`Edit ${name} study time`}
                    title="Edit today's minutes"
                    className="flex min-h-8 items-center gap-1.5 hover:text-fg"
                  >
                    {running ? clock(seconds) : Math.floor(seconds / 60)}
                    {goal ? ` / ${goal}m` : " min"}
                    <Pencil size={11} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onTimer(track)}
                    aria-label={`${running ? "Pause" : "Start"} ${name} timer`}
                    title={running ? "Pause timer" : "Start timer"}
                    className="grid size-8 place-content-center hover:text-fg"
                  >
                    {running ? <Pause size={14} /> : <Play size={14} />}
                  </button>
                </div>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

function Forecast({ study, day, logs }) {
  const result = useMemo(
    () => forecast(study.completed, { ...study, logs }, day),
    [study, logs, day],
  );
  const { done, remaining, finish, days, total, minutes, jobFinish, gained } = result;
  return (
    <div className="space-y-2 py-2">
      <div className="flex flex-wrap justify-between gap-x-3 gap-y-1">
        <span>
          <span className="text-fg">{count(done)}</span> topics complete ·{" "}
          {count(remaining)} left
        </span>
        <span>{count(Math.floor(total))} min all time</span>
      </div>
      <div className="grid grid-cols-2 gap-3 border-y border-line py-2">
        <div>
          Job readiness
          <div className="mt-0.5 text-sm font-medium text-fg">{roadmapDate(jobFinish)}</div>
          <span>
            {result.jobDays ? `${duration(result.jobDays)} left` : "Milestones complete"}
          </span>
        </div>
        <div>
          Curriculum
          <div className="mt-0.5 text-sm font-medium text-fg">{roadmapDate(finish)}</div>
          <span>{days ? `${hours(minutes)} · ${duration(days)} left` : "Complete"}</span>
        </div>
      </div>
      <table className="w-full text-right leading-6 max-[360px]:text-[10px]">
        <thead>
          <tr>
            {["Track", "Done", "Left", "Hrs left", "Days", "Finish"].map((title) => (
              <th key={title} className="font-normal first:text-left">
                {title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="text-fg">
          {Object.entries(result.byTrack).map(([track, row]) => (
            <tr key={track}>
              <td className="text-left" title={trackTitles[track]}>
                <TrackName track={track} />
              </td>
              <td>{count(row.done)}</td>
              <td>{count(row.remaining)}</td>
              <td>{count(Math.ceil(row.minutes / 60))}</td>
              <td>{count(row.days)}</td>
              <td>{row.days ? roadmapDate(row.finish) : "Done"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex flex-wrap justify-between gap-x-3">
        <span>Initial forecast · {roadmapDate(study.baseline.finish)}</span>
        <span className="text-fg">
          {gained === 0
            ? "On schedule"
            : `${duration(Math.abs(gained))} ${gained > 0 ? "gained" : "lost"}`}
        </span>
      </div>
      <details>
        <summary className="cursor-pointer hover:text-fg">
          Study totals and forecast details
        </summary>
        <div className="my-2 grid grid-cols-2 gap-x-4">
          {Object.entries(result.byTrack).map(([track, row]) => (
            <div key={track} className="flex flex-wrap justify-between gap-x-2">
              <span>
                <TrackName track={track} />
              </span>
              <span className="text-fg">{count(Math.floor(row.total))} min</span>
            </div>
          ))}
        </div>
        <div className="mt-1 space-y-1 leading-relaxed">
          <p>
            Provisional estimates use {estimates.L1}, {estimates.L2}, {estimates.L3},{" "}
            {estimates.L4} and {estimates.L5} minutes for Awareness through Mastery,{" "}
            {estimates.lab} per lab and {estimates.problem} per problem. Logged time and
            completions over the last 28 days refine each track’s pace and time per depth.
          </p>
          <p>
            The initial job-readiness estimate was {roadmapDate(study.baseline.jobFinish)}.
            It covers required job-first topics, project labs and the initial DSA attempts.
            Topic counts exclude labs and problem attempts. Dates allow one AI concept and
            one DSA problem per day.
          </p>
          <p>
            Extra means complementary knowledge. It uses additional time and any minutes
            freed up by finished tracks. Dated list dividers show the original plan for
            reference.
          </p>
        </div>
      </details>
    </div>
  );
}

export default function Dashboard({
  study,
  plan,
  day,
  onTimer,
  onMinutes,
  onOpen,
  focus,
  onJumpToday,
}) {
  const [panel, setPanel] = useState(() =>
    window.innerHeight >= 620 ? "objectives" : null,
  );
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!study.timer) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [study.timer]);

  const logs = useMemo(() => loggedTime(study, now), [study, now]);
  const time = logs[day] ?? {};
  const { actual, credited } = dailyTime(time);
  const finished =
    plan.nextIndex < 0 ||
    (credited === minimum && !plan.objectives.problem && !plan.objectives.ai);
  const inFocus = finished ? focus.separatorFocused : focus.sessionFocused;
  function toggle(name, label) {
    return (
      <button
        type="button"
        aria-expanded={panel === name}
        onClick={() => setPanel(panel === name ? null : name)}
        className={`flex min-h-8 items-center gap-1 hover:text-fg ${panel === name ? "text-fg" : ""}`}
      >
        {label}
        <ChevronDown size={13} className={panel === name ? "rotate-180" : ""} />
      </button>
    );
  }
  return (
    <section
      aria-label="Learning dashboard"
      className="shrink-0 pb-1 text-xs text-muted tabular-nums max-[400px]:text-[11px]"
    >
      <DailyProgress
        day={day}
        credited={credited}
        onJump={inFocus ? null : () => onJumpToday(finished)}
      />
      <div className="flex items-center justify-between gap-1">
        {toggle("objectives", "Objectives")}
        {study.timer ? (
          <button
            type="button"
            onClick={() => onTimer(study.timer.track)}
            aria-label={`Pause active timer for ${trackTitles[study.timer.track]}`}
            className="flex min-h-8 items-center gap-1 hover:text-fg"
          >
            <Pause size={12} /> {clock(actual)} studied
          </button>
        ) : (
          <span>
            {actual > 0 && actual < 60
              ? `${Math.floor(actual)} sec`
              : `${Math.floor(actual / 60)} min`}{" "}
            studied
          </span>
        )}
        {toggle("forecast", "Forecast")}
      </div>
      <div className="max-h-[clamp(6rem,calc(100dvh-17rem),45dvh)] overflow-y-auto overscroll-contain [scrollbar-width:thin]">
        {panel === "objectives" && (
          <Objectives
            key={day}
            plan={plan}
            time={time}
            timer={study.timer}
            onTimer={onTimer}
            onMinutes={onMinutes}
            onOpen={onOpen}
          />
        )}
        {panel === "forecast" && <Forecast study={study} day={day} logs={logs} />}
      </div>
    </section>
  );
}
