import { useMutation } from "@tanstack/react-query";

import { Button } from "@/shared/components/ui/button";
import { saveBlob } from "@/shared/lib/saveBlob";

import { downloadContentFile } from "../api/content";

/** Saves the file the content's plugin makes of it, such as a slide deck as PowerPoint. */
export function DownloadFileButton({ contentId }: { contentId: string }) {
  const download = useMutation({
    mutationFn: () => downloadContentFile(contentId),
    onSuccess: ({ blob, filename }) => saveBlob(blob, filename),
  });

  const label = download.isPending ? "Preparing file…" : "Download file";
  return (
    <>
      <Button
        size="sm"
        variant="outline"
        disabled={download.isPending}
        onClick={() => download.mutate()}
      >
        {label}
      </Button>
      {download.isError && (
        <span role="alert" className="text-xs text-destructive">
          The file could not be prepared. Try again.
        </span>
      )}
    </>
  );
}
