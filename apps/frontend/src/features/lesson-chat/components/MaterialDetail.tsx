import { ArrowLeftIcon, ExternalLinkIcon } from "lucide-react";

import { useApproveContent } from "@/features/content/hooks/useContent";
import { ContentView } from "@/features/content/components/ContentView";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { Badge } from "@/shared/components/ui/badge";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { Link } from "@/shared/router";

import { useMaterialItem } from "../hooks/useMaterialItem";
import { useVersions } from "../hooks/useLessonMaterials";
import type { Material } from "../lib/attachments";
import { versionRows } from "../lib/versionRows";
import { VersionList } from "./VersionList";

/** The material as its type is read on its own page: slides one at a time, a test with its marks. */
function MaterialBody({ contentId, version }: { contentId: string; version: number }) {
  const { item, isLoading } = useMaterialItem(contentId, version);
  if (isLoading) return <ContentSkeleton label="Loading" />;
  if (!item) return <p className="text-sm text-destructive">This version could not be read.</p>;
  return (
    <div data-material-body>
      <ContentView item={item} />
    </div>
  );
}

/**
 * One material open beside the chat, at one version: the page the server draws for it, whether
 * learners see that version, Approve on exactly that version, and every version with the chat
 * that made it.
 */
export function MaterialDetail({
  material,
  version,
  chatNameOf,
  onVersion,
  onBack,
  onChange,
}: {
  material: Material;
  version: number;
  chatNameOf: (chatId: string) => string | null;
  onVersion: (version: number) => void;
  onBack: () => void;
  /** Attach a version to the next message. */
  onChange: (version: number) => void;
}) {
  const versions = useVersions(material.contentId, true);
  const approval = useApproveContent(material.contentId);
  const row = versions.data ? versionRows(versions.data).find((r) => r.number === version) : undefined;
  const count = versions.data?.versions.length ?? material.newestVersion;

  return (
    <div className="flex flex-col gap-4" data-material-open={material.contentId}>
      <Button variant="ghost" size="sm" onClick={onBack} className="-ml-2 self-start text-muted-foreground">
        <ArrowLeftIcon aria-hidden="true" /> Materials
      </Button>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-xl font-semibold text-foreground">{material.label}</h2>
        <span className="text-xs text-muted-foreground">
          Version {version} of {count}
        </span>
        {row?.state === "approved" ? <Badge variant="success">Approved</Badge> : <Badge variant="outline">Draft</Badge>}
        <Link
          href={`/app/content/${encodeURIComponent(material.contentId)}`}
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          <ExternalLinkIcon aria-hidden="true" /> Full page
        </Link>
        {row && row.state !== "approved" ? (
          <Button
            size="sm"
            isLoading={approval.isPending}
            onClick={() => approval.mutate(version)}
            data-testid="approve-open"
          >
            Approve v{version}
          </Button>
        ) : null}
      </div>
      <MaterialBody contentId={material.contentId} version={version} />
      <section aria-label="Changed in" className="flex flex-col gap-1">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground/70">
          Changed in
        </h3>
        <VersionList
          contentId={material.contentId}
          current={version}
          chatNameOf={chatNameOf}
          onOpen={onVersion}
          onChange={onChange}
        />
      </section>
    </div>
  );
}
