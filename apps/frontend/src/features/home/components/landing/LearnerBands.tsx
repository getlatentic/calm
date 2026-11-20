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

export function LearnerBands() {
  return (
    <Section
      title="A note for each learner"
      lede="Each learner's class test score decides which kind of note they get."
      tinted
    >
      <ul className="grid gap-4 md:grid-cols-3">
        {BANDS.map((band) => (
          <li key={band.name} data-reveal>
            <Card className="h-full shadow-(--shadow)"><CardContent className="flex flex-col">
              <p className="text-lg font-semibold text-foreground">{band.name}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {band.score} on the class test
              </p>
              <p className="mt-4 text-[15px] leading-relaxed text-foreground">
                {band.note}
              </p>
              <p className="mt-auto pt-5">
                <span className="block rounded-lg bg-accent px-4 py-3 text-[15px] text-foreground">
                  <span className="block text-xs font-semibold text-primary">
                    Example question
                  </span>
                  {band.example}
                </span>
              </p>
            </CardContent></Card>
          </li>
        ))}
      </ul>
    </Section>
  );
}
