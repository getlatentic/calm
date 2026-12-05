import { Link } from "@/shared/router";

import { buttonVariants } from "@/shared/components/ui/button";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

import { PackManifestPreview } from "../components/PackManifestPreview";
import { NotFoundPage, PreviewHeader, PreviewPage } from "../components/PreviewParts";
import { usePackReview } from "../hooks/usePackReview";
import { assertNever } from "@/shared/lib/assertNever";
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
      return <ContentSkeleton label="Loading lesson preview" className="p-8" />;
    case "notFound":
      return (
        <NotFoundPage title="Lesson preview not found">
          <Link
            href={BACK_HREF}
            className={buttonVariants({ variant: "ghost", className: "mt-4 inline-block" })}
          >
            Back to lesson preview
          </Link>
        </NotFoundPage>
      );
    case "ready":
      return (
        <PreviewPage>
          <PreviewHeader
            label="Phase 2 · Lesson preview"
            action={
              <Link href={BACK_HREF} className={buttonVariants({ variant: "ghost", size: "sm" })}>
                Back to lessons
              </Link>
            }
          />
          <PackManifestPreview manifest={view.pack.manifest} />
        </PreviewPage>
      );
    default:
      return assertNever(view);
  }
}
