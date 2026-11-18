import { Section } from "./Section";

const APPROVALS = [
  { title: "The lesson plan", line: "Written from the curriculum; you edit it and approve it." },
  { title: "Every class material", line: "Lesson note, slides, class test: each waits for you." },
  { title: "Each learner's note", line: "Approve it or send it back before a learner sees it." },
];

const BANDS = ["Needs more practice", "On track", "Ready for extension"];

export function TeacherAndLearner() {
  return (
    <Section title="You stay the teacher" tinted>
      <div className="grid gap-10 md:grid-cols-2 md:gap-16">
        <div>
          <h3 className="text-lg font-semibold text-(--ink)">Nothing goes out without you</h3>
          <ul className="mt-5 divide-y divide-(--line) rounded-lg border border-(--line) bg-(--surface)">
            {APPROVALS.map((approval) => (
              <li key={approval.title} className="flex gap-3 p-4">
                <span
                  aria-hidden="true"
                  className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-(--growth-soft) text-(--growth-ink)"
                >
                  <svg viewBox="0 0 16 16" width="12" height="12">
                    <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" />
                  </svg>
                </span>
                <span>
                  <span className="block font-medium text-(--ink)">{approval.title}</span>
                  <span className="block text-sm text-(--ink-2)">{approval.line}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="text-lg font-semibold text-(--ink)">A note for each learner</h3>
          <p className="mt-3 max-w-[48ch] leading-relaxed text-(--ink-2)">
            After the class test, each learner&apos;s answers place them in a band, and their
            revision note is written for it. The objective stays the same; the support changes.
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
