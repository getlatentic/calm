import type { ReactElement } from "react";

import { Link } from "@/shared/router";

import { useLessonContent, useClassContentTypes } from "../hooks/useContent";
import { currentContent, contentStatus } from "../status";
import { ContentSummary, ContentTypeInfo } from "@/features/content/types";
import { SECTIONS, lessonContentView, typesToShow } from "../lessonSections";
import { CreateMaterial } from "./CreateMaterial";
import { MaterialList, SectionHeading } from "./LessonContentParts";
import { MaterialRow } from "./MaterialRow";
import { ErrorText, MutedText } from "@/shared/components/ui/Text";
import { Card, CardContent } from "@/shared/components/ui/card";
import { assertNever } from "@/shared/lib/assertNever";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

type MaterialCreation = {
  planVersionId: string;
  noteApproved: boolean;
};

function ContentRow({
  info,
  item,
  creation,
  madeElsewhere,
}: {
  info: ContentTypeInfo;
  item: ContentSummary | undefined;
  creation: MaterialCreation;
  madeElsewhere: string | undefined;
}) {
  const showNote = !item && Boolean(madeElsewhere);
  const action = item ? (
    <Link href={`/app/content/${item.id}`} className="text-sm font-semibold text-primary hover:underline">
      Review it →
    </Link>
  ) : null;
  if (!item && !madeElsewhere && info.made_from_a_plan_version) {
    return (
      <CreateMaterial
        info={info}
        planVersionId={creation.planVersionId}
        noteApproved={creation.noteApproved}
      />
    );
  }
  return (
    <MaterialRow
      info={info}
      status={contentStatus(item)}
      action={action}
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
  planVersionId: string;
  madeElsewhere?: Partial<Record<string, string>>;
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
    case "loading":
      return <ContentSkeleton label="Loading" />;
    case "failed":
      return <ErrorText>Couldn&apos;t load this lesson&apos;s content.</ErrorText>;
    case "ready":
      return (
        <>
          {sections.map(({ section, infos }) => (
            <Card as="section" key={section.audience} className="[--card-spacing:--spacing(5)]">
              <CardContent className="space-y-3">
                <SectionHeading title={section.title} lede={section.lede} />
                <MaterialList>
                  {infos.map((info) => (
                    <ContentRow
                      key={info.type}
                      info={info}
                      item={currentContent(loaded, info.type)}
                      creation={creation}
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
