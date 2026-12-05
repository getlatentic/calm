import { RichText } from "@calm/react";

import { ContentItem } from "@/features/content/types";

import { checkLabel, passageFor, sectionCitations, specRevisionOf } from "../evidence";
import { useSpec } from "../hooks/useContent";
import {
  CheckList,
  CheckRow,
  EvidenceGroup,
  EvidenceHint,
  EvidenceNote,
  EvidencePanel,
  PassageGroup,
  PassageList,
  PassageText,
  RequirementList,
} from "./EvidenceParts";

function Checks({ item }: { item: ContentItem }) {
  const record = item.review;
  if (!record || record.checks.length === 0) {
    return null;
  }
  const total = record.checks.length;
  const passed = record.checks.filter((check) => check.passed).length;
  const aside = `· ${passed} of ${total} passed`;
  const someFailed = passed < total;
  const ranOnOlderVersion = record.version !== item.version;
  const rows = record.checks.map((check) => ({
    key: check.check,
    passed: check.passed,
    label: checkLabel(check.check),
    message: check.message ?? undefined,
  }));
  return (
    <EvidenceGroup aside={aside} defaultOpen={someFailed} title="Checks">
      <CheckList>
        {rows.map((row) => (
          <CheckRow key={row.key} label={row.label} message={row.message} passed={row.passed} />
        ))}
      </CheckList>
      {ranOnOlderVersion && <EvidenceNote>These ran on version {record.version}; it has changed since.</EvidenceNote>}
    </EvidenceGroup>
  );
}

function PassageBody({ excerpt }: { excerpt: null | string }) {
  if (excerpt === null) {
    return <p>The passage was not recorded.</p>;
  }
  return <RichText tables text={excerpt} />;
}

function passageLabel(ref: string, title: null | string | undefined): string {
  const suffix = title ? ` · ${title}` : "";
  return `${ref}${suffix}`;
}

function Passages({ item, section }: { item: ContentItem; section: number }) {
  const record = item.review;
  const cited = sectionCitations(item).at(section);
  if (!record || !cited) {
    return null;
  }
  const citesNothing = cited.refs.length === 0;
  const aside = `· ${citesNothing ? "none" : cited.refs.length}`;
  const passages = cited.refs.map((ref) => {
    const passage = passageFor(record, ref);
    return {
      ref,
      label: passageLabel(ref, passage?.title),
      excerpt: passage ? passage.excerpt : null,
    };
  });
  return (
    <EvidenceGroup aside={aside} title="Cited in this section">
      <EvidenceNote>{cited.title}</EvidenceNote>
      {citesNothing && <EvidenceHint>This section cites no passage.</EvidenceHint>}
      <PassageList>
        {passages.map((passage) => (
          <PassageGroup key={passage.ref} label={passage.label}>
            <PassageText>
              <PassageBody excerpt={passage.excerpt} />
            </PassageText>
          </PassageGroup>
        ))}
      </PassageList>
    </EvidenceGroup>
  );
}

function WrittenTo({ item }: { item: ContentItem }) {
  const spec = useSpec(item.type, specRevisionOf(item));
  const requirements = spec.data?.requirements ?? [];
  if (requirements.length === 0) {
    return null;
  }
  return (
    <EvidenceGroup title={`What it was written to (${requirements.length})`}>
      <EvidenceNote>
        The requirements the writer was given. The app checks some of them, above; read the note against the rest.
      </EvidenceNote>
      <RequirementList>
        {requirements.map((requirement) => (
          <li key={requirement}>{requirement}</li>
        ))}
      </RequirementList>
    </EvidenceGroup>
  );
}

/** The evidence beside content: the checks, for a note what the section being read cites, and what it was written to. */
export function ReviewEvidence({ item, section = 0 }: { item: ContentItem; section?: number }) {
  if (!item.review) {
    return null;
  }
  const showPassages = item.type === "revision-note";
  return (
    <EvidencePanel>
      <Checks item={item} />
      {showPassages && <Passages item={item} section={section} />}
      <WrittenTo item={item} />
    </EvidencePanel>
  );
}
