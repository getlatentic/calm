import { ClassworkByObjective } from "@/features/study-classwork/ClassworkByObjective";
import { useLearnerClasswork } from "@/features/study-classwork/useLearnerClasswork";
import { TableSkeleton } from "@/shared/components/data-table/TableSkeleton";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/shared/components/ui/collapsible";
import { Section } from "@/shared/components/ui/Section";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { assertNever } from "@/shared/lib/assertNever";

import { resolveCleanedStep } from "./cleanedStepView";
import { CleaningList, CleaningRow, MutedNote, ScriptLayout, StepStack } from "./StepParts";
import { cleaningsOf, roleOf, type Transcript } from "./studyData";
import { ofKind } from "./transcriptLookup";
import { TranscriptText } from "./TranscriptText";
import { type LessonRecord, useLessonObjectives } from "./useLessonRecord";

const Waiting = () => <TableSkeleton label="Loading" />;

const Missing = () => <MutedNote>Not published for this lesson.</MutedNote>;

const field = (transcript: Transcript, name: string): string => {
  const value = transcript.header[name];
  const isScalar = typeof value === "string" || typeof value === "number" || typeof value === "boolean";
  return isScalar ? String(value) : "—";
};

function TeacherPagesSection({ teacher }: { teacher: Transcript | undefined }) {
  if (!teacher) {
    return (
      <Section aside={null} title="The teacher's pages">
        <Missing />
      </Section>
    );
  }
  return (
    <Section aside={`${teacher.pages.length} pages`} title="The teacher's pages">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Page</TableHead>
            <TableHead>Shows</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {teacher.pages.map((page) => (
            <TableRow key={page.file}>
              <TableCell className="font-mono text-xs text-muted-foreground">{page.file}</TableCell>
              <TableCell>{roleOf(page)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Section>
  );
}

function LearnerScriptsSection({ scripts }: { scripts: Transcript[] }) {
  if (scripts.length === 0) {
    return null;
  }
  return (
    <Section aside={`${scripts.length} scripts`} title="The learners' class work">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Learner</TableHead>
            <TableHead>Pages</TableHead>
            <TableHead>Teacher&apos;s mark</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {scripts.map((script) => (
            <TableRow key={script.source_path}>
              <TableCell className="align-top font-medium whitespace-normal text-foreground">
                {script.student_id}
              </TableCell>
              <TableCell>{script.pages.length}</TableCell>
              <TableCell>{field(script, "teacher_total")}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Section>
  );
}

/** What was photographed in the classroom: the teacher's pages by what each shows, and the scripts. */
export function PagesStep({ transcripts }: { transcripts: Transcript[] | undefined }) {
  if (!transcripts) {
    return <Waiting />;
  }
  const teacher = ofKind(transcripts, "teacher_record");
  const scripts = transcripts.filter((transcript) => transcript.kind === "learner_script");
  return (
    <StepStack gap={8}>
      <MutedNote>The photographs stay private; their transcripts are published.</MutedNote>
      <TeacherPagesSection teacher={teacher} />
      <LearnerScriptsSection scripts={scripts} />
    </StepStack>
  );
}

/** A transcript's text, or a note that none is published. */
function TranscriptOrMissing({ transcript }: { transcript: Transcript | undefined }) {
  if (!transcript) {
    return <Missing />;
  }
  return <TranscriptText text={transcript.body} />;
}

/** The teacher's pages as transcribed, word for word; this record is never edited. */
export function TranscribedStep({ transcripts }: { transcripts: Transcript[] | undefined }) {
  if (!transcripts) {
    return <Waiting />;
  }
  return <TranscriptOrMissing transcript={ofKind(transcripts, "teacher_record")} />;
}

function CleaningLog({ log }: { log: Transcript | undefined }) {
  if (!log) {
    return null;
  }
  return (
    <Collapsible className="text-sm">
      <CollapsibleTrigger className="cursor-pointer text-left text-muted-foreground hover:text-foreground">
        The full cleaning log
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-4">
        <TranscriptText text={log.body} />
      </CollapsibleContent>
    </Collapsible>
  );
}

/** What the cleaning changed in the copy the study used, each change with what licensed it. */
export function CleanedStep({ transcripts }: { transcripts: Transcript[] | undefined }) {
  const view = resolveCleanedStep(transcripts);
  switch (view.kind) {
    case "cleaned":
      return (
        <StepStack gap={8}>
          <CleaningList>
            {cleaningsOf(view.cleaned.header).map((cleaning, i) => (
              <CleaningRow key={i} what={cleaning.what}>
                <TranscriptText text={cleaning.change} />
                <TranscriptText muted text={cleaning.why} />
              </CleaningRow>
            ))}
          </CleaningList>
          <CleaningLog log={view.log} />
        </StepStack>
      );
    case "missing":
      return <Missing />;
    case "waiting":
      return <Waiting />;
    default:
      return assertNever(view);
  }
}

/** The chosen learner's script as written, beside the same work marked objective by objective. */
export function ScriptStep({
  record,
  transcripts,
  learnerId,
}: {
  learnerId: string;
  record: LessonRecord;
  transcripts: Transcript[] | undefined;
}) {
  const planVersionId = record.experiment?.plan_version_id ?? null;
  const classwork = useLearnerClasswork(planVersionId, learnerId).data;
  const objectives = useLessonObjectives(record.experiment?.experiment_id);
  if (!transcripts || !classwork || !objectives) {
    return <Waiting />;
  }
  const script = transcripts.find(
    (transcript) => transcript.kind === "learner_script" && transcript.student_id === learnerId,
  );
  return (
    <ScriptLayout>
      <Section title="As written">
        <TranscriptOrMissing transcript={script} />
      </Section>
      <Section title="As marked, by objective">
        <ClassworkByObjective classwork={classwork} objectives={objectives} />
      </Section>
    </ScriptLayout>
  );
}
