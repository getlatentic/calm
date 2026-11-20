import { Link } from "@/shared/router";

import { useLessonContent, useClassContentTypes } from "../hooks/useContent";
import { currentContent, contentStatus } from "../status";
import { ContentTypeSlug } from "@calm/react";
import { Audience, ContentSummary, ContentTypeInfo } from "@/features/content/types";
import { CreateMaterial } from "./CreateMaterial";
import { MaterialRow } from "./MaterialRow";
import { Card, CardContent } from "@/shared/components/ui/card";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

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
  if (!item && !madeElsewhere && info.made_from_a_plan_version) {
    return (
      <CreateMaterial
        info={info}
        planVersionId={planVersionId}
        noteApproved={noteApproved}
      />
    );
  }
  return (
    <MaterialRow
      info={info}
      status={contentStatus(item)}
      action={
        item ? (
          <Link
            href={`/app/content/${item.id}`}
            className="text-sm font-semibold text-primary hover:underline"
          >
            Review it →
          </Link>
        ) : null
      }
    >
      {!item && madeElsewhere ? (
        <p className="text-xs text-muted-foreground">{madeElsewhere}</p>
      ) : null}
    </MaterialRow>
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
  without = [],
}: {
  planVersionId: string;
  madeElsewhere?: Partial<Record<ContentTypeSlug, string>>;
  /** Types the page already shows in full, so their rows are left out. */
  without?: readonly ContentTypeSlug[];
}) {
  const types = useClassContentTypes();
  const lessonContent = useLessonContent(planVersionId);
  const loaded = lessonContent.data ?? [];
  const noteApproved =
    currentContent(loaded, "lesson-note")?.review_status === "approved";

  if (types.isLoading || lessonContent.isLoading) {
    return <ContentSkeleton label="Loading" />;
  }
  if (types.isError || lessonContent.isError) {
    return (
      <p className="text-sm text-destructive">
        Couldn&apos;t load this lesson&apos;s content.
      </p>
    );
  }
  return (
    <>
      {SECTIONS.map((section) => (
        <Card as="section"
     key={section.audience}
     className="[--card-spacing:--spacing(5)]"
   ><CardContent className="space-y-3">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
              {section.title}
            </p>
            <p className="text-sm text-muted-foreground">{section.lede}</p>
          </div>
          <ul className="space-y-3">
            {(types.data ?? [])
              .filter((info) => info.audience === section.audience)
              .filter((info) => !without.includes(info.type))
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
        </CardContent></Card>
      ))}
    </>
  );
}
