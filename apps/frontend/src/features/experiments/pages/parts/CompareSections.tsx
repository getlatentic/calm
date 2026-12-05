import { SectionCompare } from "@calm/react";
import { Picker } from "@/shared/components/ui/Picker";
import { Section } from "@/shared/components/ui/Section";
import { ToggleGroup, ToggleGroupItem } from "@/shared/components/ui/toggle-group";

import { bandLabel, h1Label } from "../compareLabels";
import type { ExperimentCompare } from "../useExperimentCompare";
import { MutedText } from "./Text";

/** Pick one H1 condition to show on one side of the comparison. */
function ConditionChoice({
  label,
  codes,
  value,
  onChange,
}: {
  label: string;
  codes: string[];
  value: string;
  onChange: (code: string) => void;
}) {
  return (
    <ToggleGroup
      aria-label={label}
      size="sm"
      spacing={1}
      value={[value]}
      onValueChange={(next) => {
        if (next[0]) onChange(next[0]);
      }}
    >
      {codes.map((code) => (
        <ToggleGroupItem key={code} value={code}>
          {code}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

function ClassNotesBody({ compare }: { compare: ExperimentCompare }) {
  if (compare.h1Codes.length === 0) return <MutedText>None for this lesson.</MutedText>;
  const leftLabel = h1Label(compare.h1Left);
  const rightLabel = h1Label(compare.h1Right);
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <ConditionChoice
          label="Left"
          codes={compare.h1Codes}
          value={compare.h1Left}
          onChange={compare.chooseH1Left}
        />
        <span className="text-sm text-muted-foreground">vs</span>
        <ConditionChoice
          label="Right"
          codes={compare.h1Codes}
          value={compare.h1Right}
          onChange={compare.chooseH1Right}
        />
      </div>
      <SectionCompare
        leftLabel={leftLabel}
        rightLabel={rightLabel}
        left={compare.leftManifest}
        right={compare.rightManifest}
      />
    </>
  );
}

/** Two H1 conditions of the class revision note, side by side. */
export function ClassNotesSection({ compare }: { compare: ExperimentCompare }) {
  return (
    <Section title="Class revision notes">
      <ClassNotesBody compare={compare} />
    </Section>
  );
}

function LearnerNotesBody({ compare }: { compare: ExperimentCompare }) {
  const band = compare.activeBand;
  if (compare.bandOptions.length === 0 || !band) return <MutedText>None for this lesson.</MutedText>;
  const bandBadge = bandLabel(band.band);
  return (
    <>
      <Picker
        label="Learner"
        options={compare.bandOptions}
        value={band.learner_id}
        onChange={compare.chooseLearner}
      />
      <SectionCompare
        leftLabel="Base (P0)"
        rightLabel="Personalised (P1)"
        rightBadge={bandBadge}
        left={band.base}
        right={band.personalised}
      />
    </>
  );
}

/** One learner's base note (P0) against their personalised note (P1). */
export function LearnerNotesSection({ compare }: { compare: ExperimentCompare }) {
  return (
    <Section title="Learner revision notes" aside="Each learner's P0 against their P1">
      <LearnerNotesBody compare={compare} />
    </Section>
  );
}
