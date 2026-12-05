import type { ReactNode } from "react";

import { LINK } from "@/shared/components/ui/link-style";
import { Section } from "@/shared/components/ui/Section";

import { useExperimentProvenance } from "../hooks/useExperimentProvenance";
import { assertNever } from "../lib/assertNever";
import { DatasetRelease, hubTreeUrl, Provenance } from "../lib/provenance";
import { type ProvenanceView, resolveProvenance } from "../lib/provenanceView";
import { Note } from "./ExperimentText";

const short = (sha: string) => sha.slice(0, 7);

function Facts({ children }: { children: ReactNode }) {
  return <dl className="grid grid-cols-[9rem_1fr] gap-x-6 gap-y-2 text-sm">{children}</dl>;
}

function Releases({ datasets }: { datasets: DatasetRelease[] }) {
  return (
    <ul className="space-y-0.5">
      {datasets.map((dataset) => (
        <li key={dataset.repo}>
          <a
            className={LINK}
            href={hubTreeUrl(dataset)}
            rel="noreferrer"
            target="_blank"
            title={`PROVENANCE.json sha256 ${dataset.provenance_sha256}`}
          >
            {dataset.repo}
          </a>
          <span className="ml-2 font-mono text-xs text-muted-foreground">
            @ {short(dataset.revision)}
          </span>
        </li>
      ))}
    </ul>
  );
}

function ImportedOn({ source }: { source: NonNullable<Provenance["source"]> }) {
  return (
    <>
      {new Date(source.imported_at).toLocaleDateString(undefined, { dateStyle: "medium" })}
      <span
        className="ml-2 font-mono text-xs text-muted-foreground"
        title={`importer sha256 ${source.importer_sha256}`}
      >
        importer {short(source.importer_sha256)}
      </span>
    </>
  );
}

function PromptVersions({ lines }: { lines: string[] }) {
  return (
    <ul className="space-y-0.5">
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}

function Row({ term, children }: { children: ReactNode; term: string; }) {
  return (
    <>
      <dt className="text-muted-foreground">{term}</dt>
      <dd className="text-foreground">{children}</dd>
    </>
  );
}

function FactsList({ view }: { view: Extract<ProvenanceView, { kind: "facts" }> }) {
  return (
    <Facts>
      {view.source && (
        <>
          <Row term="Released as">
            <Releases datasets={view.source.datasets} />
          </Row>
          <Row term="Imported">
            <ImportedOn source={view.source} />
          </Row>
        </>
      )}
      {view.generation && (
        <>
          <Row term="Model">{view.generation.models}</Row>
          <Row term="Prompt version">
            <PromptVersions lines={view.generation.promptVersions} />
          </Row>
        </>
      )}
    </Facts>
  );
}

/**
 * Where the experiment's notes came from and what wrote them: for an imported study, the
 * published release at its exact Hub commits and the importer that read it; for every
 * experiment, the model and prompt version behind its notes.
 */
export function ProvenanceSection({ experimentId }: { experimentId: string }) {
  const provenance = useExperimentProvenance(experimentId).data;
  if (!provenance) return null;
  const view = resolveProvenance(provenance);

  switch (view.kind) {
    case "empty":
      return (
        <Section title="Provenance">
          <Note>Nothing generated yet.</Note>
        </Section>
      );
    case "facts":
      return (
        <Section title="Provenance">
          <FactsList view={view} />
        </Section>
      );
    default:
      return assertNever(view);
  }
}
