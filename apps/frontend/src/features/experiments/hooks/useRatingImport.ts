import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { importRatings } from "../lib/api";
import type { RatingImportResult } from "../lib/experiments";
import { parseRatingImport } from "../lib/ratingImportPayload";

/** Bulk-imports pasted offline ratings, keeping the last result or the reason the paste was refused. */
export function useRatingImport() {
  const queryClient = useQueryClient();
  const [parseError, setParseError] = useState<string | null>(null);
  const [result, setResult] = useState<RatingImportResult | null>(null);

  const mutation = useMutation({
    mutationFn: importRatings,
    onSuccess: (data) => {
      setResult(data);
      void queryClient.invalidateQueries({ queryKey: ["experimentRatings"] });
      void queryClient.invalidateQueries({ queryKey: ["investigationResults"] });
    },
  });

  const submit = (payload: string) => {
    setParseError(null);
    setResult(null);
    const parsed = parseRatingImport(payload);
    if ("error" in parsed) {
      setParseError(parsed.error);
      return;
    }
    mutation.mutate(parsed.rows);
  };

  return { parseError, result, submit, isPending: mutation.isPending };
}
