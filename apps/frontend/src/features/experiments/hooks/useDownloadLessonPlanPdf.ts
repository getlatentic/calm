"use client";

import { useMutation } from "@tanstack/react-query";

import { downloadLessonPlanPdf, downloadPackPdf } from "../lib/api";

/** Triggers a local browser save for a downloaded blob. */
const saveBlob = ({ blob, filename }: { blob: Blob; filename: string }) => {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(objectUrl);
};

/**
 * Downloads the lesson plan as a WeasyPrint PDF and saves it locally.
 * Same render pipeline as the H1/H2/audit pack exports.
 */
export const useDownloadLessonPlanPdf = (planVersionId: string | null | undefined) =>
  useMutation({
    mutationFn: async () => downloadLessonPlanPdf(planVersionId ?? ""),
    onSuccess: saveBlob,
  });

/** Downloads one review pack (C0–C4 / P0–P1) as a PDF and saves it locally. */
export const useDownloadPackPdf = () =>
  useMutation({
    mutationFn: (artefactId: string) => downloadPackPdf(artefactId),
    onSuccess: saveBlob,
  });
