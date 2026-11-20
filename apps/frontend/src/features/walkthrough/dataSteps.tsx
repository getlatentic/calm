import { Section } from "@/shared/components/ui/Section";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/shared/components/ui/collapsible";

import { ClassworkByObjective } from "@/features/study-classwork/ClassworkByObjective";
import { useLearnerClasswork } from "@/features/study-classwork/useLearnerClasswork";

import { TranscriptText } from "./TranscriptText";
import { type Transcript, type TranscriptKind, cleaningsOf, roleOf } from "./studyData";
import { type LessonRecord, useLessonObjectives } from "./useLessonRecord";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { TableSkeleton } from "@/shared/components/data-table/TableSkeleton";

const Waiting = () => <TableSkeleton label="Loading" />;
const Missing = () => <p className="text-sm text-muted-foreground">Not published for this lesson.</p>;

const ofKind = (transcripts: Transcript[], kind: TranscriptKind) =>
  transcripts.find((transcript) => transcript.kind === kind);

const field = (transcript: Transcript, name: string): string => {
  const value = transcript.header[name];
  return value == null ? "—" : String(value);
};

/** What was photographed in the classroom: the teacher's pages by what each shows, and the scripts. */
export function PagesStep({ transcripts }: { transcripts: Transcript[] | undefined }) {
  if (!transcripts) return <Waiting />;
  const teacher = ofKind(transcripts, "teacher_record");
  const scripts = transcripts.filter((transcript) => transcript.kind === "learner_script");
  return (
    <div className="space-y-8">
      <p className="text-sm text-muted-foreground">The photographs stay private; their transcripts are published.</p>
      <Section title="The teacher's pages" aside={teacher ? `${teacher.pages.length} pages` : null}>
        {teacher ? (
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
        ) : (
          <Missing />
        )}
      </Section>
      {scripts.length > 0 ? (
        <Section title="The learners' class work" aside={`${scripts.length} scripts`}>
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
                  <TableCell className="align-top font-medium whitespace-normal text-foreground">{script.student_id}</TableCell>
                  <TableCell>{script.pages.length}</TableCell>
                  <TableCell>{field(script, "teacher_total")}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Section>
      ) : null}
    </div>
  );
}

/** The teacher's pages as transcribed, word for word; this record is never edited. */
export function TranscribedStep({ transcripts }: { transcripts: Transcript[] | undefined }) {
  if (!transcripts) return <Waiting />;
  const record = ofKind(transcripts, "teacher_record");
  return record ? <TranscriptText text={record.body} /> : <Missing />;
}

/** What the cleaning changed in the copy the study used, each change with what licensed it. */
export function CleanedStep({ transcripts }: { transcripts: Transcript[] | undefined }) {
  if (!transcripts) return <Waiting />;
  const cleaned = ofKind(transcripts, "teacher_cleaned");
  const log = ofKind(transcripts, "cleaning_log");
  if (!cleaned) return <Missing />;
  return (
    <div className="space-y-8">
      <ol className="divide-y divide-border border-y border-border">
        {cleaningsOf(cleaned.header).map((cleaning, i) => (
          <li key={i} className="grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[9rem_minmax(0,1fr)]">
            <p className="text-sm font-medium text-foreground">{cleaning.what}</p>
            <div className="space-y-1">
              <TranscriptText text={cleaning.change} />
              <TranscriptText text={cleaning.why} muted />
            </div>
          </li>
        ))}
      </ol>
      {log ? (
        <Collapsible className="text-sm">
          <CollapsibleTrigger className="cursor-pointer text-left text-muted-foreground hover:text-foreground">
            The full cleaning log
          </CollapsibleTrigger>
          <CollapsibleContent className="mt-4">
            <TranscriptText text={log.body} />
          </CollapsibleContent>
        </Collapsible>
      ) : null}
    </div>
  );
}

/** The chosen learner's script as written, beside the same work marked objective by objective. */
export function ScriptStep({
  record,
  transcripts,
  learnerId,
}: {
  record: LessonRecord;
  transcripts: Transcript[] | undefined;
  learnerId: string;
}) {
  const planVersionId = record.experiment?.plan_version_id ?? null;
  const classwork = useLearnerClasswork(planVersionId, learnerId).data;
  const objectives = useLessonObjectives(record.experiment?.experiment_id);
  if (!transcripts || !classwork || !objectives) return <Waiting />;
  const script = transcripts.find(
    (transcript) => transcript.kind === "learner_script" && transcript.student_id === learnerId,
  );
  return (
    <div className="grid gap-8 xl:grid-cols-2">
      <Section title="As written">{script ? <TranscriptText text={script.body} /> : <Missing />}</Section>
      <Section title="As marked, by objective">
        <ClassworkByObjective classwork={classwork} objectives={objectives} />
      </Section>
    </div>
  );
}
