import { useState } from "react";

import { errorMessageOr } from "@/shared/lib/errorMessage";

import { getBlindingKey } from "../api";
import { blindingKeyCsv } from "../lib/blindingKeyCsv";

function downloadCsv(csv: string, filename: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

/** Fetches the blinding key and saves it as a CSV; reports progress and a failure message. */
export function useBlindingKeyDownload(experimentId: string) {
  const [isDownloading, setIsDownloading] = useState(false);
  const [error, setError] = useState<null | string>(null);

  const download = async () => {
    setIsDownloading(true);
    setError(null);
    try {
      const rows = await getBlindingKey(experimentId);
      downloadCsv(blindingKeyCsv(rows), `${experimentId}-blinding-key.csv`);
    } catch (err) {
      setError(errorMessageOr(err, "Couldn't load the blinding key."));
    } finally {
      setIsDownloading(false);
    }
  };

  return {
    isDownloading,
    error,
    hasError: error !== null,
    buttonLabel: isDownloading ? "Preparing…" : "Download blinding key (CSV)",
    download,
  };
}
