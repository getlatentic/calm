import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { buttonVariants } from "@/shared/components/ui/button";
import { assertNever } from "@/shared/lib/assertNever";
import { Link } from "@/shared/router";

import { PackManifestPreview } from "../components/PackManifestPreview";
import { NotFoundPage, PreviewHeader, PreviewPage } from "../components/PreviewParts";
import { usePackReview } from "../hooks/usePackReview";
import { resolveLessonPreviewView } from "./lessonPreviewView";

const BACK_HREF = "/app/lesson-preview";

/**
 * Read-only teacher preview of one compiled lesson's revision note. Renders the
 * same clean sectioned reader the review queue uses (PackManifestPreview →
 * ReviewNoteSections), without the approve / revision controls — so the teacher
 * sees exactly what a student would, before personalising.
 */
export default function LessonPreviewPage({
  artefactId,
}: {
  artefactId: string;
}) {
  const { pack, isLoading, isError } = usePackReview(artefactId);
  const view = resolveLessonPreviewView({ pack, isLoading, isError });

  switch (view.kind) {
    case "loading":
      return <ContentSkeleton className="p-8" label="Loading lesson preview" />;
    case "notFound":
      return (
        <NotFoundPage title="Lesson preview not found">
          <Link
            className={buttonVariants({ variant: "ghost", className: "mt-4 inline-block" })}
            href={BACK_HREF}
          >
            Back to lesson preview
          </Link>
        </NotFoundPage>
      );
    case "ready":
      return (
        <PreviewPage>
          <PreviewHeader
            action={
              <Link className={buttonVariants({ variant: "ghost", size: "sm" })} href={BACK_HREF}>
                Back to lessons
              </Link>
            }
            label="Phase 2 · Lesson preview"
          />
          <PackManifestPreview manifest={view.pack.manifest} />
        </PreviewPage>
      );
    default:
      return assertNever(view);
  }
}
