import { Button } from "@/shared/components/ui/button";

export function PacketBriefButton({ onOpen, size }: { onOpen: () => void; size?: "sm" }) {
  return (
    <Button size={size} type="button" variant="outline" onClick={onOpen}>
      View packet brief
    </Button>
  );
}

export function WorksheetButton({
  onDownload,
  isLoading,
  size,
}: {
  isLoading: boolean;
  onDownload?: () => void;
  size?: "sm";
}) {
  if (!onDownload) {
    return null;
  }
  return (
    <Button isLoading={isLoading} size={size} type="button" variant="outline" onClick={onDownload}>
      Download worksheet PDF
    </Button>
  );
}
