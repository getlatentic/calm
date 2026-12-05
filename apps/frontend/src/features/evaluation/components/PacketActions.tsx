import { Button } from "@/shared/components/ui/button";

export function PacketBriefButton({
  onOpen,
  size,
}: {
  onOpen: () => void;
  size?: "sm";
}) {
  return (
    <Button onClick={onOpen} size={size} type="button" variant="outline">
      View packet brief
    </Button>
  );
}

export function WorksheetButton({
  onDownload,
  isLoading,
  size,
}: {
  onDownload?: () => void;
  isLoading: boolean;
  size?: "sm";
}) {
  if (!onDownload) return null;
  return (
    <Button isLoading={isLoading} onClick={onDownload} size={size} type="button" variant="outline">
      Download worksheet PDF
    </Button>
  );
}
