import { useState } from "react";

import { fetchReviewNotePdf } from "@/features/student/api/reviewNote";
import { saveBlob } from "@/shared/lib/saveBlob";

export type ReviewNotePdfExport = {
  downloading: boolean;
  exportPdf: (artefactId: string) => Promise<void>;
  failed: boolean;
};

/** Downloading a revision note as a PDF: whether it is under way, whether the last try failed, and how to start one. */
export function useReviewNotePdfExport(): ReviewNotePdfExport {
  const [downloading, setDownloading] = useState(false);
  const [failed, setFailed] = useState(false);

  const exportPdf = async (artefactId: string) => {
    setDownloading(true);
    setFailed(false);
    try {
      const { blob, filename } = await fetchReviewNotePdf(artefactId);
      saveBlob(blob, filename);
    } catch {
      setFailed(true);
    } finally {
      setDownloading(false);
    }
  };

  return { downloading, failed, exportPdf };
}
