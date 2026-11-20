import { Section } from "@/shared/components/site/Section";

/** The three bands CALM writes for (calm.learners.building and calm.revision_note.adaptation_parameters). */
const BANDS = [
  { name: "Needs more practice", score: "Below 50%", from: 0, to: 50, note: "Smaller steps, every line of the example worked, easier practice first." },
  { name: "On track", score: "50% to 74%", from: 50, to: 75, note: "The rule and why it works, then practice at the class's level." },
  { name: "Ready for extension", score: "75% and above", from: 75, to: 100, note: "A short recap, then practice beyond the class." },
];

export function LearnerBands() {
  return (
    <Section
      title="A note for each learner"
      lede="The class test places each learner in a band. Their revision note is written for it."
      tinted
    >
      <ul className="grid gap-4 md:grid-cols-3">
        {BANDS.map((band) => (
          <li key={band.name} className="rounded-2xl border border-(--line) bg-(--bg) p-6">
            <p className="text-lg font-semibold text-(--ink)">{band.name}</p>
            <p className="mt-1 text-sm text-(--ink-2)">{band.score} on the class test</p>
            <div aria-hidden="true" className="relative mt-4 h-2 rounded-full bg-(--line)">
              <span
                className="absolute inset-y-0 rounded-full bg-(--accent)"
                style={{ left: `${band.from}%`, width: `${band.to - band.from}%` }}
              />
            </div>
            <p className="mt-5 text-[15px] leading-relaxed text-(--ink)">{band.note}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}
