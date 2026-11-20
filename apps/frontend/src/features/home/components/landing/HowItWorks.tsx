import { CheckIcon } from "lucide-react";

import { Section } from "@/shared/components/site/Section";

const STEPS = [
  { title: "Curriculum objective", body: "Each lesson starts from an objective in the NERDC scheme of work.", approved: false },
  { title: "Lesson plan", body: "CALM drafts the plan for that objective.", approved: true },
  { title: "Class materials", body: "A lesson note and a class test, written from your plan.", approved: true },
  { title: "Learner notes", body: "A revision note for each learner, from their class test.", approved: true },
];

export function HowItWorks() {
  return (
    <Section
      id="how-it-works"
      title="One objective, from the plan to each learner"
      lede="Nothing reaches a learner until you approve it."
    >
      <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((step, index) => (
          <li
            key={step.title}
            data-testid="how-it-works-step"
            className="flex flex-col rounded-2xl border border-(--line) bg-(--surface) p-6 shadow-(--shadow)"
          >
            <span
              aria-hidden="true"
              className="grid size-9 place-items-center rounded-full bg-(--accent-soft) font-serif text-base font-semibold text-(--accent-deep)"
            >
              {index + 1}
            </span>
            <h3 className="mt-5 text-lg font-semibold text-(--ink)">{step.title}</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-(--ink-2)">{step.body}</p>
            {step.approved ? (
              <p className="mt-auto inline-flex items-center gap-1.5 self-start pt-5 text-sm font-semibold text-(--growth-ink)">
                <CheckIcon aria-hidden="true" className="size-4" />
                You approve
              </p>
            ) : null}
          </li>
        ))}
      </ol>
    </Section>
  );
}
