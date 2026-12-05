import { useState } from "react";

import type { LessonStepStructured, StepActivity } from "../blocks/lesson-schema";

import { LessonNoteManifest } from "../content-types";
import { Pager } from "../controls/Pager";
import { SectionItem, SectionLabel, SectionList } from "../layout/NoteParts";
import { NoteText } from "../text/NoteText";
import {
  Activity,
  NoteColumn,
  PagedNote,
  StepActivities,
  StepBody,
  StepCard,
  SwitchBar,
  SwitchButton,
  SwitchGroup,
} from "./LessonNoteParts";
import { layoutOptions, type NoteLayout, type NoteSectionView, noteSectionViews } from "./noteSections";

const WHO: Record<StepActivity["who"], string> = {
  teacher: "Teacher",
  student: "Students",
};

/** What happens in the step, in the teacher's words: the plan's activities, in order. */
function StepProse({ step }: { step: LessonStepStructured }) {
  if (!step.activities?.length) {
    return null;
  }
  return (
    <StepActivities>
      {step.activities.map((activity, index) => (
        <Activity key={index} who={WHO[activity.who]}>
          <NoteText text={activity.what} />
        </Activity>
      ))}
    </StepActivities>
  );
}

function LayoutSwitch({ layout, onChange }: { layout: NoteLayout; onChange: (next: NoteLayout) => void }) {
  return (
    <SwitchGroup>
      {layoutOptions(layout).map((option) => (
        <SwitchButton key={option.value} selected={option.selected} onSelect={() => onChange(option.value)}>
          {option.label}
        </SwitchButton>
      ))}
    </SwitchGroup>
  );
}

function PagedStep({ view }: { view: NoteSectionView }) {
  return (
    <StepCard>
      <SectionLabel fixed>{view.label}</SectionLabel>
      <StepBody>
        {view.prose && <StepProse step={view.prose} />}
        <NoteText text={view.body} />
      </StepBody>
    </StepCard>
  );
}

/**
 * The lesson note, one section per lesson step, in plan order.
 *
 * Given the plan's steps, it shows the note as the teacher prepares it — what the teacher and
 * the students do in each step, above the content — or as it is used in class, the content
 * alone. The note holds only the content; the teacher's prose is the plan's activities.
 */
export function LessonNoteView({
  manifest,
  steps,
  paged = false,
}: {
  manifest: LessonNoteManifest;
  /** One step at a time, filling the height it is given, for the teacher's review page. */
  paged?: boolean;
  steps?: LessonStepStructured[];
}) {
  const [layout, setLayout] = useState<NoteLayout>("prepared");
  const views = noteSectionViews({ sections: manifest.sections, steps, layout });
  if (paged) {
    return (
      <PagedNote>
        {steps && (
          <SwitchBar>
            <LayoutSwitch layout={layout} onChange={setLayout} />
          </SwitchBar>
        )}
        <Pager count={views.length} label="Step">
          {(index) => <PagedStep view={views[index]} />}
        </Pager>
      </PagedNote>
    );
  }
  return (
    <NoteColumn>
      {steps && <LayoutSwitch layout={layout} onChange={setLayout} />}
      <SectionList>
        {views.map((view) => (
          <SectionItem key={view.key}>
            <SectionLabel>{view.label}</SectionLabel>
            {view.prose && <StepProse step={view.prose} />}
            <NoteText text={view.body} />
          </SectionItem>
        ))}
      </SectionList>
    </NoteColumn>
  );
}
