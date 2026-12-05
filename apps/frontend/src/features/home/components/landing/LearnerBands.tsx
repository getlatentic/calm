import type { ReactNode } from "react";

import { Section } from "@/shared/components/site/Section";
import { Card, CardContent } from "@/shared/components/ui/card";

/** The three bands CALM writes for (calm.learners.building and calm.revision_note.adaptation_parameters). */
const BANDS = [
  {
    name: "Needs more practice",
    score: "Below 50%",
    note: "Step-by-step explanations, every line of the example worked, easier questions first.",
    example:
      "Write 7/4 as a mixed fraction. Hint: how many times does 4 go into 7?",
  },
  {
    name: "On track",
    score: "50% to 74%",
    note: "The rule and why it works, then questions at the lesson's level.",
    example: "Write 23/5 as a mixed fraction.",
  },
  {
    name: "Ready for extension",
    score: "75% and above",
    note: "A short recap, then questions that go beyond the lesson.",
    example: "Write 3 2/5 as an improper fraction and explain each step.",
  },
];

function BandList({ children }: { children: ReactNode }) {
  return <ul className="grid gap-4 md:grid-cols-3">{children}</ul>;
}

function BandItem({ children }: { children: ReactNode }) {
  return <li data-reveal>{children}</li>;
}

function BandCard({ children }: { children: ReactNode }) {
  return (
    <Card className="h-full shadow-(--shadow)">
      <CardContent className="flex flex-col">{children}</CardContent>
    </Card>
  );
}

function BandName({ children }: { children: ReactNode }) {
  return <p className="text-lg font-semibold text-foreground">{children}</p>;
}

function BandScore({ children }: { children: ReactNode }) {
  return <p className="mt-1 text-sm text-muted-foreground">{children}</p>;
}

function BandNote({ children }: { children: ReactNode }) {
  return <p className="mt-4 text-[15px] leading-relaxed text-foreground">{children}</p>;
}

function ExampleQuestion({ children }: { children: ReactNode }) {
  return (
    <p className="mt-auto pt-5">
      <span className="block rounded-lg bg-accent px-4 py-3 text-[15px] text-foreground">
        <span className="block text-xs font-semibold text-primary">Example question</span>
        {children}
      </span>
    </p>
  );
}

export function LearnerBands() {
  return (
    <Section
      tinted
      lede="Each learner's class test score decides which kind of note they get."
      title="A note for each learner"
    >
      <BandList>
        {BANDS.map((band) => (
          <BandItem key={band.name}>
            <BandCard>
              <BandName>{band.name}</BandName>
              <BandScore>{band.score} on the class test</BandScore>
              <BandNote>{band.note}</BandNote>
              <ExampleQuestion>{band.example}</ExampleQuestion>
            </BandCard>
          </BandItem>
        ))}
      </BandList>
    </Section>
  );
}
