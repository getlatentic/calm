"use client";

type SelectedLesson = {
  term: string;
  week: number;
  topic: string;
  subtopic_title: string;
};

/**
 * The compact "selected lesson" bar shown above the generator. Replaces the fixed
 * syllabus sidebar: it shows the current lesson (or a prompt) and an affordance to
 * open the syllabus-map drawer to change it.
 */
export function SelectedLessonBar({
  session,
  onChange,
}: {
  session: SelectedLesson | null;
  onChange: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border border-(--line) bg-(--surface) p-4">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onChange}
          aria-label="Open syllabus map"
          className="flex h-10 w-10 items-center justify-center bg-(--accent-soft) text-(--accent) transition-colors hover:bg-[#f3dcce]"
        >
          ☰
        </button>
        <div>
          {session ? (
            <>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-(--faint)">
                {session.term} · Week {session.week} · {session.topic}
              </p>
              <p className="font-semibold text-(--ink)">{session.subtopic_title}</p>
            </>
          ) : (
            <>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-(--faint)">
                No lesson selected
              </p>
              <p className="font-semibold text-(--ink)">Choose a lesson to begin</p>
            </>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={onChange}
        className="text-sm font-medium text-(--accent) transition-colors hover:text-(--accent-deep)"
      >
        {session ? "Change lesson" : "Choose lesson"}
      </button>
    </div>
  );
}
