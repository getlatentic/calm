import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";

import type { H2PacketDetail } from "../types";
import { ReviewPackPreview } from "./ReviewPackPreview";

type CandidateDialogProps = {
  candidate: H2PacketDetail["candidates"][number];
  packetId: string;
  openPackId: string | null;
  onClose: () => void;
};

function CandidatePackDialog({ candidate, packetId, openPackId, onClose }: CandidateDialogProps) {
  const isOpen = openPackId === candidate.candidate_id;
  const handleOpenChange = (open: boolean) => {
    if (!open) onClose();
  };
  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>{`Full ${candidate.label} pack`}</DialogTitle>
        </DialogHeader>
        <div className="max-h-[80vh] overflow-y-auto">
          <ReviewPackPreview
            anchorPrefix={`${candidate.candidate_id}-${packetId}`}
            label={`${candidate.label} pack`}
            pack={candidate.pack}
            showStepNavigator
            tone="candidate"
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** One dialog per blinded candidate, each holding that candidate's full pack. */
export function H2PackDialogs({
  detail,
  openPackId,
  onClose,
}: {
  detail: H2PacketDetail;
  openPackId: string | null;
  onClose: () => void;
}) {
  return detail.candidates.map((candidate) => (
    <CandidatePackDialog
      key={candidate.candidate_id}
      candidate={candidate}
      packetId={detail.evaluation_packet_id}
      openPackId={openPackId}
      onClose={onClose}
    />
  ));
}
