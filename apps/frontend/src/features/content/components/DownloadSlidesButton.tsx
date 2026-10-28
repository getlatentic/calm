import { useMutation } from "@tanstack/react-query";

import { Button } from "@/shared/components/ui/Button";
import { saveBlob } from "@/shared/lib/saveBlob";

import { downloadSlideDeck } from "../api/content";

/** Saves the slide deck as a PowerPoint file the teacher can show or edit. */
export function DownloadSlidesButton({ contentId }: { contentId: string }) {
  const download = useMutation({
    mutationFn: () => downloadSlideDeck(contentId),
    onSuccess: ({ blob, filename }) => saveBlob(blob, filename),
  });

  return (
    <>
      <Button
        size="sm"
        variant="outline"
        disabled={download.isPending}
        onClick={() => download.mutate()}
      >
        {download.isPending ? "Preparing slides…" : "Download PowerPoint"}
      </Button>
      {download.isError ? (
        <span role="alert" className="text-xs text-(--danger-ink)">
          The slides could not be prepared. Try again.
        </span>
      ) : null}
    </>
  );
}
