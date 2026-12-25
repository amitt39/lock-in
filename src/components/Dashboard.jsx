import { memo, useState } from "react";
import { LocateFixed, Pencil, X } from "lucide-react";
import { roadmapDate, trackTitles } from "../../data/topics";
import { dailyTime, goals, minimum } from "../../data/scheduler";

const selectMinutes = (input) => input?.select();

function DailyProgress({ day, done, total, onJump }) {
  const percent = total ? (done / total) * 100 : 0;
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
        aria-label="Today's task progress"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        title={`${done} of ${total} scheduled tasks complete`}
        className="flex items-center gap-[inherit]"
      >
        {segment(Math.max(0, percent * 2 - 100))}
        {done} / {total}
      </span>
    </div>
  );
}

function TrackTime({ track, seconds, onMinutes }) {
  const [editing, setEditing] = useState(false);
  const name = trackTitles[track];
  const minutes = Math.floor(seconds / 60);

  if (editing) {
    return (
      <form
        className="flex items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          onMinutes(track, event.currentTarget.elements.minutes.valueAsNumber);
          setEditing(false);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") setEditing(false);
        }}
      >
        {name}
        <input
          type="number"
          name="minutes"
          min="0"
          max="1440"
          required
          aria-label={`${name} minutes today`}
          className="w-16 border-b border-line bg-transparent py-1 text-fg"
          defaultValue={minutes}
          ref={selectMinutes}
        />
        <span>min today</span>
        <button type="submit" className="py-1 text-fg hover:underline">
          Save
        </button>
        <button
          type="button"
          className="p-1"
          aria-label="Cancel editing time"
          onClick={() => setEditing(false)}
        >
          <X size={14} />
        </button>
      </form>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setEditing(true)}
        aria-label={`Edit ${name} study time`}
        title="Edit today's minutes"
        className="flex min-h-8 items-center gap-1.5 hover:text-fg"
      >
        {name} · {minutes}
        {goals[track] ? ` / ${goals[track]}m` : " min"}
        <Pencil size={11} />
      </button>
    </>
  );
}

const Dashboard = memo(function Dashboard({
  study,
  plan,
  day,
  daily,
  onMinutes,
  track,
  focus,
  onJumpToday,
}) {
  const time = study.logs[day] ?? {};
  const { credited } = dailyTime(time);
  const finished =
    plan.nextIndex < 0 ||
    (credited === minimum && !plan.objectives.problem && !plan.objectives.ai);
  const inFocus = finished ? focus.separatorFocused : focus.sessionFocused;

  return (
    <section
      aria-label="Learning dashboard"
      className="shrink-0 pb-1 text-xs text-muted tabular-nums max-[400px]:text-[11px]"
    >
      <DailyProgress
        day={day}
        done={daily?.done ?? 0}
        total={daily?.total ?? 0}
        onJump={inFocus ? null : () => onJumpToday(finished)}
      />
      {track && (
        <div className="flex min-h-8 items-center justify-center">
          <TrackTime
            key={`${day}-${track}`}
            track={track}
            seconds={time[track] ?? 0}
            onMinutes={onMinutes}
          />
        </div>
      )}
    </section>
  );
});

export default Dashboard;
