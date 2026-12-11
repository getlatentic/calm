import type { ContentLink } from "@calm/react";

import { useMutation } from "@tanstack/react-query";

import { downloadContentFile } from "@/features/content/api/content";
import { saveBlob } from "@/shared/lib/saveBlob";
import { useRouter } from "@/shared/router";

/**
 * What a link the agent wrote to saved content does: a link to its file saves the file, signed in
 * as the teacher; a link to the content opens it beside the chat when the chat can, else on its page.
 */
export function useContentLinks(onOpen?: (contentId: string, version: null | number) => void) {
  const router = useRouter();
  const download = useMutation({
    mutationFn: downloadContentFile,
    onSuccess: ({ blob, filename }) => saveBlob(blob, filename),
  });
  const follow = (link: ContentLink) => {
    if (link.file) {
      download.mutate(link.contentId);
    } else if (onOpen) {
      onOpen(link.contentId, null);
    } else {
      router.push(`/app/content/${encodeURIComponent(link.contentId)}`);
    }
  };
  return { follow, downloadFailed: download.isError };
}
