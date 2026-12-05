import type { ReactNode } from "react";

import { DATASET_URL, OPEN_DATA_URL } from "@/shared/brand/brand";
import { Section } from "@/shared/components/site/Section";

import { CardGrid, LinkedCard } from "./StudyParts";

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

function DatasetLink({ name, children }: { name: string; children: ReactNode }) {
  return (
    <a href={DATASET_URL(name)} target="_blank" rel="noreferrer" className="group block h-full no-underline">
      {children}
    </a>
  );
}

function DatasetTitle({ children }: { children: ReactNode }) {
  return <span className="block font-semibold text-foreground">{children}</span>;
}

function DatasetLine({ children }: { children: ReactNode }) {
  return <span className="mt-1 block text-sm text-muted-foreground">{children}</span>;
}

function DatasetName({ children }: { children: ReactNode }) {
  return <span className="mt-3 block font-mono text-xs text-primary">{children}</span>;
}

function AllDatasetsLink() {
  return (
    <a href={OPEN_DATA_URL} target="_blank" rel="noreferrer" className="mt-6 inline-flex text-sm font-semibold text-primary underline underline-offset-4">
      All datasets on Hugging Face
    </a>
  );
}

export function Datasets() {
  return (
    <Section id="data" title="Datasets" tinted>
      <CardGrid columns={2}>
        {DATASETS.map((dataset) => (
          <li key={dataset.name}>
            <DatasetLink name={dataset.name}>
              <LinkedCard>
                <DatasetTitle>{dataset.title}</DatasetTitle>
                <DatasetLine>{dataset.line}</DatasetLine>
                <DatasetName>{dataset.name}</DatasetName>
              </LinkedCard>
            </DatasetLink>
          </li>
        ))}
      </CardGrid>
      <AllDatasetsLink />
    </Section>
  );
}
