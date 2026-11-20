import { CheckIcon } from "lucide-react";

import { Section } from "@/shared/components/site/Section";
import { Card, CardContent } from "@/shared/components/ui/card";

const STEPS = [
  {
    title: "Pick an objective",
    body: "An objective from your curriculum's scheme of work.",
    approved: false,
  },
  {
    title: "Make the lesson plan",
    body: "Write it, import yours, or let CALM draft it.",
    approved: true,
  },
  {
    title: "Review class materials",
    body: "CALM writes the lesson note and class test from your plan.",
    approved: true,
  },
  {
    title: "Review learner notes",
    body: "Each learner's class test decides what their note covers.",
    approved: true,
  },
];

export function HowItWorks() {
  return (
    <Section
      id="how-it-works"
      title="How CALM works"
      lede="Nothing reaches a learner until you approve it."
    >
      <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((step, index) => (
          <li
            key={step.title}
            data-testid="how-it-works-step"
            data-reveal
            className="relative"
          >
            {index > 0 ? (
              <span
                aria-hidden="true"
                data-connector
                className="absolute top-10 -left-4 hidden h-px w-4 origin-left bg-primary/25 lg:block"
              />
            ) : null}
            <Card className="h-full shadow-(--shadow)"><CardContent className="flex flex-col">
              <span
                aria-hidden="true"
                className="grid size-9 place-items-center rounded-full bg-accent font-serif text-base font-semibold text-primary"
              >
                {index + 1}
              </span>
              <h3 className="mt-5 text-lg font-semibold text-foreground">
                {step.title}
              </h3>
              <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
                {step.body}
              </p>
              {step.approved ? (
                <p className="mt-auto inline-flex items-center gap-1.5 self-start pt-5 text-sm font-semibold text-success">
                  <CheckIcon aria-hidden="true" className="size-4" />
                  You approve
                </p>
              ) : null}
            </CardContent></Card>
          </li>
        ))}
      </ol>
    </Section>
  );
}
