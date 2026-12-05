import type { ReactElement } from "react";

import { ContentSummary, ContentTypeInfo } from "@/features/content/types";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { Card, CardContent } from "@/shared/components/ui/card";
import { ErrorText, MutedText } from "@/shared/components/ui/Text";
import { assertNever } from "@/shared/lib/assertNever";
import { Link } from "@/shared/router";

import { useClassContentTypes, useLessonContent } from "../hooks/useContent";
import { lessonContentView, SECTIONS, typesToShow } from "../lessonSections";
import { contentStatus, currentContent } from "../status";
import { CreateMaterial } from "./CreateMaterial";
import { MaterialList, SectionHeading } from "./LessonContentParts";
import { MaterialRow } from "./MaterialRow";

type MaterialCreation = {
  noteApproved: boolean;
  planVersionId: string;
};

function ContentRow({
  info,
  item,
  creation,
  madeElsewhere,
}: {
  creation: MaterialCreation;
  info: ContentTypeInfo;
  item: ContentSummary | undefined;
  madeElsewhere: string | undefined;
}) {
  const showNote = !item && Boolean(madeElsewhere);
  const action = item ? (
    <Link className="text-sm font-semibold text-primary hover:underline" href={`/app/content/${item.id}`}>
      Review it →
    </Link>
  ) : null;
  if (!item && !madeElsewhere && info.made_from_a_plan_version) {
    return (
      <CreateMaterial
        info={info}
        noteApproved={creation.noteApproved}
        planVersionId={creation.planVersionId}
      />
    );
  }
  return (
    <MaterialRow
      action={action}
      info={info}
      status={contentStatus(item)}
    >
      {showNote && <MutedText size="xs">{madeElsewhere}</MutedText>}
    </MaterialRow>
  );
}

function sectionsToShow(types: ContentTypeInfo[], without: readonly string[], loaded: ContentSummary[]) {
  return SECTIONS.map((section) => ({
    section,
    infos: typesToShow(types, section.audience, without, loaded),
  }));
}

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
  madeElsewhere?: Partial<Record<string, string>>;
  planVersionId: string;
  /** Types the page already shows in full, so their rows are left out. */
  without?: readonly string[];
}): ReactElement {
  const types = useClassContentTypes();
  const lessonContent = useLessonContent(planVersionId);
  const loaded = lessonContent.data ?? [];
  const noteApproved = currentContent(loaded, "lesson-note")?.review_status === "approved";
  const creation = { planVersionId, noteApproved };
  const view = lessonContentView(types, lessonContent);
  const sections = sectionsToShow(types.data ?? [], without, loaded);
  switch (view.kind) {
    case "failed":
      return <ErrorText>Couldn&apos;t load this lesson&apos;s content.</ErrorText>;
    case "loading":
      return <ContentSkeleton label="Loading" />;
    case "ready":
      return (
        <>
          {sections.map(({ section, infos }) => (
            <Card key={section.audience} as="section" className="[--card-spacing:--spacing(5)]">
              <CardContent className="space-y-3">
                <SectionHeading lede={section.lede} title={section.title} />
                <MaterialList>
                  {infos.map((info) => (
                    <ContentRow
                      key={info.type}
                      creation={creation}
                      info={info}
                      item={currentContent(loaded, info.type)}
                      madeElsewhere={madeElsewhere[info.type]}
                    />
                  ))}
                </MaterialList>
              </CardContent>
            </Card>
          ))}
        </>
      );
    default:
      return assertNever(view);
  }
}
