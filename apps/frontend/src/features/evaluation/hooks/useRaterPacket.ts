import { useState } from "react";

import type {
  EvaluationHypothesis,
  EvaluationRatingSaveRequest,
  H1PacketDetail,
  H2PacketDetail,
} from "../types";

import {
  laneHref,
  packetHref,
  queuePosition,
  type QueuePosition,
} from "../services/packetQueue";
import {
  useDownloadH1Worksheet,
  useDownloadH2Worksheet,
  useEvaluationPacket,
  useEvaluationQueue,
  useSaveEvaluationRating,
} from "./useEvaluation";
import { useRaterSession } from "./useRaterSession";

/** What both lanes share once a packet is open. */
type PacketContext = {
  backHref: string;
  continueToReview: () => void;
  downloadWorksheet: () => Promise<void>;
  isDownloadingWorksheet: boolean;
  isSaving: boolean;
  nextPacketHref: string | undefined;
  position: QueuePosition;
  reopenBrief: () => void;
  save: (payload: EvaluationRatingSaveRequest) => Promise<void>;
  sessionName: string;
  /** The brief the rater reads first, then the review itself. */
  stage: "intro" | "review";
};

export type H1Packet = PacketContext & { detail: H1PacketDetail; hypothesis: "H1"; };

export type H2Packet = PacketContext & {
  closePack: () => void;
  detail: H2PacketDetail;
  hypothesis: "H2";
  openPack: (candidateId: string) => void;
  /** The candidate whose full pack is open in the preview dialog. */
  openPackId: null | string;
};

export type RaterPacket = H1Packet | H2Packet;

export type RaterPacketView =
  | { backHref: string; status: "missing"; }
  | { packet: RaterPacket; status: "ready"; }
  | { status: "loading" }
  | { status: "restoring" }
  | { status: "signed-out" };

/** The worksheet download of the lane being rated; the other lane's stays idle. */
function useWorksheetDownload(
  hypothesis: EvaluationHypothesis,
  packetId: string,
  raterId: string | undefined
) {
  const h1 = useDownloadH1Worksheet(
    hypothesis === "H1" ? packetId : undefined,
    hypothesis === "H1" ? raterId : undefined
  );
  const h2 = useDownloadH2Worksheet(
    hypothesis === "H2" ? packetId : undefined,
    hypothesis === "H2" ? raterId : undefined
  );
  const active = hypothesis === "H1" ? h1 : h2;
  return { isPending: active.isPending, run: () => active.mutateAsync().then(() => undefined) };
}

/** The brief shows first; the rater moves on to the review and can open the brief again. */
function usePacketBrief(packetKey: string) {
  // Keyed by packet, so opening another packet shows its brief again.
  const [briefReadFor, setBriefReadFor] = useState<null | string>(null);
  return {
    stage: briefReadFor === packetKey ? ("review" as const) : ("intro" as const),
    continueToReview: () => setBriefReadFor(packetKey),
    reopenBrief: () => setBriefReadFor(null),
  };
}

function usePackPreview() {
  const [openPackId, setOpenPackId] = useState<null | string>(null);
  return { openPackId, openPack: setOpenPackId, closePack: () => setOpenPackId(null) };
}

/** Models one blinded packet for the signed-in rater: what to show, the queue around it, and its actions. */
export function useRaterPacket(hypothesis: EvaluationHypothesis, packetId: string): RaterPacketView {
  const { session, isHydrated } = useRaterSession();
  const raterId = session?.rater_id;
  const packetQuery = useEvaluationPacket(hypothesis, packetId, raterId);
  const queueQuery = useEvaluationQueue(hypothesis, raterId);
  const saveMutation = useSaveEvaluationRating(hypothesis, packetId, raterId);
  const worksheet = useWorksheetDownload(hypothesis, packetId, raterId);
  const brief = usePacketBrief(`${hypothesis}/${packetId}`);
  const preview = usePackPreview();

  const backHref = laneHref(hypothesis);
  const detail = packetQuery.data;
  if (!isHydrated) return { status: "restoring" };
  if (!session) return { status: "signed-out" };
  if (packetQuery.isError) return { status: "missing", backHref };
  if (!detail) return { status: "loading" };

  const position = queuePosition(
    queueQuery.data ?? [],
    packetId,
    Boolean(detail.existing_rating)
  );
  const context: PacketContext = {
    backHref,
    nextPacketHref: position.nextPacketId ? packetHref(hypothesis, position.nextPacketId) : undefined,
    position,
    sessionName: session.display_name,
    ...brief,
    isSaving: saveMutation.isPending,
    save: (payload) => saveMutation.mutateAsync(payload).then(() => undefined),
    isDownloadingWorksheet: worksheet.isPending,
    downloadWorksheet: worksheet.run,
  };
  if (detail.hypothesis === "H1") {
    return { status: "ready", packet: { ...context, hypothesis: "H1", detail } };
  }
  return { status: "ready", packet: { ...context, ...preview, hypothesis: "H2", detail } };
}
