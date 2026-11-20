import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";

import { Button } from "@/shared/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/shared/components/ui/collapsible";
import { Textarea } from "@/shared/components/ui/textarea";

import { importRatings } from "../lib/api";
import { RatingImportResult, RatingImportRow } from "../lib/experiments";
import { Card, CardContent } from "@/shared/components/ui/card";

type FormValues = { payload: string };

const PLACEHOLDER = `[
  {"packet_code": "PKT-...", "rater_name": "Rater A", "overall_score": 3.5},
  {"packet_code": "PKT-...", "rater_name": "Rater B", "overall_score": 4}
]`;

/**
 * Research-manager action: paste a JSON array of offline ratings (packet_code +
 * rater_name + overall_score) to bulk-import them — e.g. ratings collected on paper
 * or in a spreadsheet. Imported ratings flow straight into the results dashboards.
 */
export function OfflineRatingImport() {
  const queryClient = useQueryClient();
  const { register, handleSubmit } = useForm<FormValues>({
    defaultValues: { payload: "" },
  });
  const [parseError, setParseError] = useState<string | null>(null);
  const [result, setResult] = useState<RatingImportResult | null>(null);

  const mutation = useMutation({
    mutationFn: (rows: RatingImportRow[]) => importRatings(rows),
    onSuccess: (data) => {
      setResult(data);
      void queryClient.invalidateQueries({ queryKey: ["experimentRatings"] });
      void queryClient.invalidateQueries({
        queryKey: ["investigationResults"],
      });
    },
  });

  const submit = handleSubmit((values) => {
    setParseError(null);
    setResult(null);
    let rows: RatingImportRow[];
    try {
      const parsed = JSON.parse(values.payload);
      rows = Array.isArray(parsed) ? parsed : parsed.ratings;
      if (!Array.isArray(rows))
        throw new Error("Expected an array of rating rows.");
    } catch (error) {
      setParseError(error instanceof Error ? error.message : "Invalid JSON.");
      return;
    }
    mutation.mutate(rows);
  });

  return (
    <Card size="sm"><CardContent>
      <Collapsible>
        <CollapsibleTrigger className="cursor-pointer text-left text-base font-semibold text-foreground">
          Import offline ratings
        </CollapsibleTrigger>
        <CollapsibleContent>
          <p className="mt-2 text-xs text-muted-foreground">
            Paste a JSON array of {`{packet_code, rater_name, overall_score}`}{" "}
            rows.
          </p>
          <Textarea
            {...register("payload")}
            rows={6}
            placeholder={PLACEHOLDER}
            className="mt-3 min-h-32 p-2 font-mono text-xs md:text-xs"
          />
          <div className="mt-2 flex items-center justify-between gap-3">
            <div className="text-xs">
              {parseError ? (
                <span className="text-destructive">{parseError}</span>
              ) : null}
              {result ? (
                <span className="text-muted-foreground">
                  Imported {result.imported}, updated {result.updated}, skipped{" "}
                  {result.skipped}
                  {result.errors.length
                    ? ` · ${result.errors.length} error(s)`
                    : ""}
                </span>
              ) : null}
            </div>
            <Button size="sm" onClick={submit} isLoading={mutation.isPending}>
              Import ratings
            </Button>
          </div>
          {result && result.errors.length ? (
            <ul className="mt-2 max-h-32 space-y-0.5 overflow-auto text-xs text-destructive">
              {result.errors.map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
          ) : null}
        </CollapsibleContent>
      </Collapsible>
    </CardContent></Card>
  );
}
