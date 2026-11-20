import { DATASET_URL, OPEN_DATA_URL } from "@/shared/brand/brand";
import { Section } from "@/shared/components/site/Section";
import { Card } from "@/shared/components/ui/card";

const DATASETS = [
  {
    name: "ng-jss1-math-curriculum",
    title: "Curriculum",
    line: "Objectives and scheme of work.",
  },
  {
    name: "ng-jss1-math-textbook-linkage",
    title: "Textbook linkage",
    line: "Textbook pages for each objective.",
  },
  {
    name: "ng-jss1-math-lesson-plans",
    title: "Lesson plans",
    line: "Lessons, notes and learners' work.",
  },
  {
    name: "ng-jss1-math-alignment-ratings",
    title: "Alignment ratings",
    line: "Generated materials and expert ratings.",
  },
];

export function Datasets() {
  return (
    <Section id="data" title="Datasets" tinted>
      <ul className="grid gap-4 md:grid-cols-2">
        {DATASETS.map((dataset) => (
          <li key={dataset.name}>
            <a
              href={DATASET_URL(dataset.name)}
              target="_blank"
              rel="noreferrer"
              className="group block h-full no-underline"
            >
              <Card
                size="sm"
                className="h-full transition-colors group-hover:border-(--accent)"
              >
                <span className="block font-semibold text-(--ink)">
                  {dataset.title}
                </span>
                <span className="mt-1 block text-sm text-(--ink-2)">
                  {dataset.line}
                </span>
                <span className="mt-3 block font-mono text-xs text-(--accent-deep)">
                  {dataset.name}
                </span>
              </Card>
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
        All datasets on Hugging Face
      </a>
    </Section>
  );
}
