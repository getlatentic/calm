import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";

import type { H2PacketDetail } from "../types";

import { ReviewPackPreview } from "./ReviewPackPreview";

type CandidateDialogProps = {
  candidate: H2PacketDetail["candidates"][number];
  onClose: () => void;
  openPackId: null | string;
  packetId: string;
};

function CandidatePackDialog({ candidate, packetId, openPackId, onClose }: CandidateDialogProps) {
  const isOpen = openPackId === candidate.candidate_id;
  const handleOpenChange = (open: boolean) => {
    if (!open) {
      onClose();
    }
  };
  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>{`Full ${candidate.label} pack`}</DialogTitle>
        </DialogHeader>
        <div className="max-h-[80vh] overflow-y-auto">
          <ReviewPackPreview
            showStepNavigator
            anchorPrefix={`${candidate.candidate_id}-${packetId}`}
            label={`${candidate.label} pack`}
            pack={candidate.pack}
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
  onClose: () => void;
  openPackId: null | string;
}) {
  return detail.candidates.map((candidate) => (
    <CandidatePackDialog
      key={candidate.candidate_id}
      candidate={candidate}
      openPackId={openPackId}
      packetId={detail.evaluation_packet_id}
      onClose={onClose}
    />
  ));
}
