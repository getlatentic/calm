import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { assertNever } from "@/shared/lib/assertNever";

import { PreviewNotice } from "../components/preview/PreviewNotice";
import { ReadyPackPreview } from "../components/preview/ReadyPackPreview";
import { type PackPreview, usePackPreview } from "../hooks/usePackPreview";
import { MutedText, NoticeTitle, TextLink } from "./parts/Text";

type Notice = Exclude<PackPreview, { kind: "ready" }>;

function LoadingNotice({ label }: { label: string }) {
  return (
    <PreviewNotice>
      <ContentSkeleton label={label} />
    </PreviewNotice>
  );
}

type PackNoticeProps = { code: string; conditionCode: string; experimentId: string; notice: Notice; };

function PackNotice({ notice, code, conditionCode, experimentId }: PackNoticeProps) {
  switch (notice.kind) {
    case "experimentMissing":
      return (
        <PreviewNotice>
          <MutedText>Experiment not found.</MutedText>
        </PreviewNotice>
      );
    case "loadingExperiment":
      return <LoadingNotice label="Loading experiment" />;
    case "loadingPack":
      return <LoadingNotice label={`Loading ${code} pack`} />;
    case "notGenerated":
      return (
        <PreviewNotice stacked>
          <NoticeTitle>
            {code} hasn&apos;t been generated yet
          </NoticeTitle>
          <MutedText>
            No succeeded condition run for {code} in this experiment&apos;s executions.
          </MutedText>
          <TextLink href={`/research/experiments/${experimentId}/run`}>
            Open Test tab to trigger a run →
          </TextLink>
        </PreviewNotice>
      );
    case "packFailed":
      return (
        <PreviewNotice stacked>
          <NoticeTitle>Couldn&apos;t load {code} pack</NoticeTitle>
          <MutedText>Artefact: {notice.artefactId}</MutedText>
        </PreviewNotice>
      );
    case "unknownCode":
      return (
        <PreviewNotice stacked>
          <NoticeTitle>Unknown condition</NoticeTitle>
          <MutedText>
            <code>{conditionCode}</code> is not one of the H1 conditions (C0, C1, C2, C3).
          </MutedText>
        </PreviewNotice>
      );
    default:
      return assertNever(notice);
  }
}

/**
 * Researcher-facing READ-ONLY preview of one H1 condition's review pack (C0–C3).
 * Offers every succeeded run of the condition (a study's draws; `?draw=N`, else the
 * latest) and renders the chosen pack with whatever the study's raters recorded about it.
 * The raw `artefact_id` is shown small in the header for cross-reference with logs.
 */
export function ConditionPackPreviewPage({
  experimentId,
  conditionCode,
}: {
  conditionCode: string;
  experimentId: string;
}) {
  const preview = usePackPreview(experimentId, conditionCode);
  const code = conditionCode.toUpperCase();

  if (preview.kind === "ready") return <ReadyPackPreview code={code} preview={preview} />;
  return (
    <PackNotice
      code={code}
      conditionCode={conditionCode}
      experimentId={experimentId}
      notice={preview}
    />
  );
}
