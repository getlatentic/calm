import { useState } from "react";

import { LiveWork } from "@/features/content-chat/LiveWork";
import { Link } from "@/shared/router";

import { Badge } from "@/shared/components/ui/Badge";
import { Button } from "@/shared/components/ui/Button";

import { useGenerationProgress } from "../hooks/useGenerationProgress";
import {
  useGenerateContent,
  useLessonContent,
  useContentTypes,
} from "../hooks/useContent";
import {
  EXPERT_SOURCES,
  audienceLine,
  currentContent,
  contentStatus,
} from "../status";
import {
  Audience,
  ContentSummary,
  ContentTypeInfo,
  ContentTypeSlug,
  ExpertSources,
} from "../types";

function SpecDetails({ info }: { info: ContentTypeInfo }) {
  const { spec } = info;
  return (
    <details className="text-xs text-(--ink-2)">
      <summary className="cursor-pointer text-(--accent-deep)">
        What it must do (spec revision {spec.revision})
      </summary>
      <div className="mt-2 space-y-2">
        <p className="font-semibold">Structure</p>
        <ul className="list-disc pl-5">
          {spec.structure.map((part) => (
            <li key={part}>{part}</li>
          ))}
        </ul>
        <p className="font-semibold">Requirements</p>
        <ul className="list-disc pl-5">
          {spec.requirements.map((requirement) => (
            <li key={requirement}>{requirement}</li>
          ))}
        </ul>
        {spec.adaptable.length > 0 ? (
          <p>
            <span className="font-semibold">Adapted to a learner in:</span>{" "}
            {spec.adaptable.join(", ")}
          </p>
        ) : (
          <p>Never adapted to a learner.</p>
        )}
      </div>
    </details>
  );
}

/** Which expert content a revision note is grounded in; the teacher's lesson note by default. */
function SourcesChoice({
  value,
  onChange,
  noteApproved,
}: {
  value: ExpertSources;
  onChange: (sources: ExpertSources) => void;
  noteApproved: boolean;
}) {
  return (
    <label className="flex flex-wrap items-center gap-2 text-xs text-(--ink-2)">
      Grounded in
      <select
        value={value}
        onChange={(event) => onChange(event.target.value as ExpertSources)}
        className="rounded-md border border-(--line) bg-(--surface) px-2 py-1 text-xs text-(--ink)"
      >
        {EXPERT_SOURCES.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <span className="text-(--muted)">
        {value === "textbook"
          ? "The lesson note is not read."
          : noteApproved
            ? "Your approved lesson note is read; a step it does not cover uses the textbook."
            : "Your lesson note is not approved yet, so the textbook is used until it is."}
      </span>
    </label>
  );
}

function CreateContent({
  info,
  planVersionId,
  noteApproved,
}: {
  info: ContentTypeInfo;
  planVersionId: string;
  noteApproved: boolean;
}) {
  const generate = useGenerateContent(planVersionId, info.type);
  const [sources, setSources] = useState<ExpertSources>("lesson-note");
  const [instructions, setInstructions] = useState("");
  const choosesSources = info.type === "revision-note";
  const takesInstructions = info.engine === "mcp";
  const progress = useGenerationProgress(
    planVersionId,
    info.type,
    generate.isPending && takesInstructions,
  );
  return (
    <>
      {choosesSources ? (
        <SourcesChoice
          value={sources}
          onChange={setSources}
          noteApproved={noteApproved}
        />
      ) : null}
      {takesInstructions ? (
        <label className="block space-y-1 text-xs text-(--ink-2)">
          Tell the agent what you want (optional)
          <textarea
            value={instructions}
            onChange={(event) => setInstructions(event.target.value)}
            rows={3}
            maxLength={4000}
            placeholder="For example: three questions, one of them on word problems, with prices in naira."
            className="block w-full rounded-md border border-(--line) bg-(--surface) px-2 py-1.5 text-sm text-(--ink)"
          />
          <span className="text-(--muted)">
            When it is made, keep talking to the same agent from its page.
          </span>
        </label>
      ) : null}
      <div className="flex flex-wrap items-center gap-4">
        <Button
          size="sm"
          variant="secondary"
          isLoading={generate.isPending}
          onClick={() =>
            generate.create({
              sources: choosesSources ? sources : undefined,
              instructions:
                takesInstructions && instructions.trim()
                  ? instructions.trim()
                  : undefined,
            })
          }
        >
          {generate.isPending ? "Creating…" : "Create it"}
        </Button>
        {generate.isError ? (
          <span className="text-xs text-(--danger-ink)">
            Couldn&apos;t create it — try again.
          </span>
        ) : null}
      </div>
      {generate.isPending && takesInstructions ? (
        <LiveWork
          events={progress}
          title={`The agent is writing the ${info.label.toLowerCase()}`}
          footer="It takes a few minutes. When it is made, keep talking to the same agent from its page."
        />
      ) : null}
    </>
  );
}

function ContentRow({
  info,
  item,
  planVersionId,
  noteApproved,
  madeElsewhere,
}: {
  info: ContentTypeInfo;
  item: ContentSummary | undefined;
  planVersionId: string;
  noteApproved: boolean;
  madeElsewhere: string | undefined;
}) {
  const status = contentStatus(item);
  return (
    <li className="space-y-2 border-t border-(--line) pt-3 first:border-t-0 first:pt-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-(--ink)">{info.label}</p>
        <Badge variant={status.variant}>{status.label}</Badge>
      </div>
      <p className="text-xs text-(--ink-2)">{info.spec.material}</p>
      <p className="text-xs text-(--muted)">
        For {audienceLine(info.spec.audience)}
      </p>
      <SpecDetails info={info} />
      {item ? (
        <Link
          href={`/research/teacher/content/${item.id}`}
          className="text-sm font-semibold text-(--accent-deep) hover:underline"
        >
          Review it →
        </Link>
      ) : madeElsewhere ? (
        <p className="text-xs text-(--muted)">{madeElsewhere}</p>
      ) : info.made_from_a_plan_version ? (
        <CreateContent
          info={info}
          planVersionId={planVersionId}
          noteApproved={noteApproved}
        />
      ) : null}
    </li>
  );
}

const SECTIONS: { audience: Audience; title: string; lede: string }[] = [
  {
    audience: "teacher",
    title: "Teaching content",
    lede: "What you teach from: your plan and the note for each step.",
  },
  {
    audience: "learner",
    title: "Learning materials",
    lede: "What your students get. Each reaches no one until you approve it.",
  },
];

/**
 * Every content type for this lesson, from the server's list of types, grouped by who it is
 * for: where each stands, what it must do, and the teacher's next action.
 *
 * `madeElsewhere` names, per type, the step that makes it on this page instead of the card.
 */
export function LessonContentCard({
  planVersionId,
  madeElsewhere = {},
}: {
  planVersionId: string;
  madeElsewhere?: Partial<Record<ContentTypeSlug, string>>;
}) {
  const types = useContentTypes();
  const lessonContent = useLessonContent(planVersionId);
  const loaded = lessonContent.data ?? [];
  const noteApproved =
    currentContent(loaded, "lesson-note")?.review_status === "approved";

  if (types.isLoading || lessonContent.isLoading) {
    return <p className="text-sm text-(--muted)">Loading…</p>;
  }
  if (types.isError || lessonContent.isError) {
    return (
      <p className="text-sm text-(--danger-ink)">
        Couldn&apos;t load this lesson&apos;s content.
      </p>
    );
  }
  return (
    <>
      {SECTIONS.map((section) => (
        <section
          key={section.audience}
          className="space-y-3 rounded-2xl border border-(--line) bg-(--surface) p-5"
        >
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-(--accent-deep)">
              {section.title}
            </p>
            <p className="text-sm text-(--ink-2)">{section.lede}</p>
          </div>
          <ul className="space-y-3">
            {(types.data ?? [])
              .filter((info) => info.audience === section.audience)
              .filter(
                (info) => !info.retired || currentContent(loaded, info.type),
              )
              .map((info) => (
                <ContentRow
                  key={info.type}
                  info={info}
                  item={currentContent(loaded, info.type)}
                  planVersionId={planVersionId}
                  noteApproved={noteApproved}
                  madeElsewhere={madeElsewhere[info.type]}
                />
              ))}
          </ul>
        </section>
      ))}
    </>
  );
}
