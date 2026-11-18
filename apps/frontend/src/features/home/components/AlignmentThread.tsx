/**
 * One curriculum objective, carried through everything CALM makes from it. The objective and
 * the lesson are real: JSS1 Mathematics, Fractions, Mixed fractions.
 */
const OBJECTIVE = "Convert improper fractions to mixed fractions and vice versa";

interface Stage {
  kind: string;
  item: string;
  approved: boolean;
}

const STAGES: Stage[] = [
  { kind: "Curriculum", item: "JSS1 Mathematics · Fractions", approved: false },
  { kind: "Lesson plan", item: "Mixed fractions, week 4", approved: true },
  { kind: "Class materials", item: "Lesson note · Class test", approved: true },
  { kind: "Learner's note", item: "A revision note for one learner", approved: true },
];

// The thread through each chip reaches half the gap past the card's padding on each side, so
// neighbouring segments meet in the gap. The first starts at its chip; the last ends there.
const SEGMENT = [
  "left-0 -right-[calc(1rem+10px)]",
  "-left-[calc(1rem+10px)] -right-[calc(1rem+10px)]",
  "-left-[calc(1rem+10px)] -right-[calc(1rem+10px)]",
  "-left-[calc(1rem+10px)] right-0",
];

function Tick() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" className="shrink-0">
      <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="1.75" />
    </svg>
  );
}

export function AlignmentThread() {
  return (
    <figure aria-label={`One objective in every material: ${OBJECTIVE}`}>
      <ol className="grid gap-4 md:grid-cols-4 md:gap-5">
        {STAGES.map((stage, index) => (
          <li
            key={stage.kind}
            className="relative flex flex-col gap-3 rounded-lg border border-(--line) bg-(--surface) p-4"
          >
            {index < STAGES.length - 1 ? (
              <span
                aria-hidden="true"
                className="absolute -bottom-4 left-1/2 h-4 w-px bg-(--accent) md:hidden"
              />
            ) : null}
            <span className="text-xs font-semibold text-(--ink-2)">{stage.kind}</span>
            <span className="text-[15px] leading-snug text-(--ink) md:min-h-[2lh]">{stage.item}</span>
            <span className="relative">
              <span
                aria-hidden="true"
                style={{ animationDelay: `${index * 160}ms` }}
                className={`calm-thread-segment absolute top-1/2 hidden h-px bg-(--accent) md:block ${SEGMENT[index]}`}
              />
              <span className="relative block rounded-sm border border-(--accent)/30 bg-(--accent-soft) px-2.5 py-1.5 font-mono text-[11.5px] leading-snug text-(--accent-deep)">
                {OBJECTIVE}
              </span>
            </span>
            <span
              className={`mt-auto flex items-center gap-1.5 text-xs ${stage.approved ? "font-medium text-(--growth-ink)" : "text-(--ink-2)"}`}
            >
              {stage.approved ? (
                <>
                  <Tick />
                  Approved by the teacher
                </>
              ) : (
                "Where the objective comes from"
              )}
            </span>
          </li>
        ))}
      </ol>
    </figure>
  );
}
