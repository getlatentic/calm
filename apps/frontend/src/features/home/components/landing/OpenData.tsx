import { DATASET_URL, OPEN_DATA_URL } from "@/shared/brand/brand";

import { Section } from "./Section";

const DATASETS = [
  { name: "ng-jss1-math-curriculum", title: "Curriculum", line: "The JSS1 Mathematics curriculum and scheme of work, objective by objective." },
  { name: "ng-jss1-math-textbook-linkage", title: "Textbook linkage", line: "An open textbook, its images, and which parts teach each objective." },
  { name: "ng-jss1-math-lesson-plans", title: "Lesson plans", line: "The study's lessons, the teacher's notes and the learners' work." },
  { name: "ng-jss1-math-alignment-ratings", title: "Alignment ratings", line: "What CALM wrote, and how expert teachers rated it." },
];

export function OpenData() {
  return (
    <Section
      id="open-data"
      title="The study's data is open"
      lede="Four datasets on Hugging Face, free to download after a short access request."
      tinted
    >
      <ul className="grid gap-4 md:grid-cols-2">
        {DATASETS.map((dataset) => (
          <li key={dataset.name}>
            <a
              href={DATASET_URL(dataset.name)}
              target="_blank"
              rel="noreferrer"
              className="block h-full rounded-lg border border-(--line) bg-(--surface) p-5 no-underline transition hover:border-(--accent)"
            >
              <span className="block font-semibold text-(--ink)">{dataset.title}</span>
              <span className="mt-1 block text-sm leading-relaxed text-(--ink-2)">{dataset.line}</span>
              <span className="mt-3 block font-mono text-xs text-(--accent-deep)">{dataset.name}</span>
            </a>
          </li>
        ))}
      </ul>
      <a
        href={OPEN_DATA_URL}
        target="_blank"
        rel="noreferrer"
        className="mt-6 inline-flex text-sm font-semibold text-(--accent-deep) underline underline-offset-4"
      >
        See all four in the CALM datasets collection
      </a>
    </Section>
  );
}
