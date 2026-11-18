import { Section } from "@/shared/components/site/Section";

const APPROVALS = ["The lesson plan", "Every class material", "Each learner's note"];

const BANDS = ["Needs more practice", "On track", "Ready for extension"];

export function TeacherAndLearner() {
  return (
    <Section title="You stay the teacher" tinted>
      <div className="grid gap-10 md:grid-cols-2 md:gap-16">
        <div>
          <h3 className="text-lg font-semibold text-(--ink)">Nothing goes out without you</h3>
          <ul className="mt-5 divide-y divide-(--line) rounded-lg border border-(--line) bg-(--surface)">
            {APPROVALS.map((approval) => (
              <li key={approval} className="flex items-center gap-3 p-4">
                <span
                  aria-hidden="true"
                  className="grid size-6 shrink-0 place-items-center rounded-full bg-(--growth-soft) text-(--growth-ink)"
                >
                  <svg viewBox="0 0 16 16" width="12" height="12">
                    <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" />
                  </svg>
                </span>
                <span className="font-medium text-(--ink)">{approval}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="text-lg font-semibold text-(--ink)">A note for each learner</h3>
          <p className="mt-3 max-w-[48ch] leading-relaxed text-(--ink-2)">
            The class test places each learner in a band; their note is written for it.
          </p>
          <ul className="mt-5 flex flex-wrap gap-2">
            {BANDS.map((band) => (
              <li
                key={band}
                className="rounded-full border border-(--accent)/25 bg-(--accent-soft) px-3 py-1.5 text-sm font-medium text-(--accent-deep)"
              >
                {band}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Section>
  );
}
