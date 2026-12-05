import type { ReactNode } from "react";

import { useForm } from "react-hook-form";

import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/shared/components/ui/collapsible";
import { Textarea } from "@/shared/components/ui/textarea";

import { useRatingImport } from "../hooks/useRatingImport";
import { RatingImportResult } from "../lib/experiments";

type FormValues = { payload: string };

const PLACEHOLDER = `[
  {"packet_code": "PKT-...", "rater_name": "Rater A", "overall_score": 3.5},
  {"packet_code": "PKT-...", "rater_name": "Rater B", "overall_score": 4}
]`;

function ImportHint() {
  return (
    <p className="mt-2 text-xs text-muted-foreground">
      Paste a JSON array of {`{packet_code, rater_name, overall_score}`} rows.
    </p>
  );
}

function ImportFooter({ children }: { children: ReactNode }) {
  return <div className="mt-2 flex items-center justify-between gap-3">{children}</div>;
}

function ImportStatus({
  parseError,
  result,
}: {
  parseError: null | string;
  result: null | RatingImportResult;
}) {
  const errorCount = result?.errors.length ?? 0;
  const errorSuffix = errorCount ? ` · ${errorCount} error(s)` : "";
  return (
    <div className="text-xs">
      {parseError && <span className="text-destructive">{parseError}</span>}
      {result && (
        <span className="text-muted-foreground">
          Imported {result.imported}, updated {result.updated}, skipped {result.skipped}
          {errorSuffix}
        </span>
      )}
    </div>
  );
}

function ImportErrors({ errors }: { errors: string[] }) {
  return (
    <ul className="mt-2 max-h-32 space-y-0.5 overflow-auto text-xs text-destructive">
      {errors.map((error) => (
        <li key={error}>{error}</li>
      ))}
    </ul>
  );
}

/**
 * Research-manager action: paste a JSON array of offline ratings (packet_code +
 * rater_name + overall_score) to bulk-import them — e.g. ratings collected on paper
 * or in a spreadsheet. Imported ratings flow straight into the results dashboards.
 */
export function OfflineRatingImport() {
  const { register, handleSubmit } = useForm<FormValues>({
    defaultValues: { payload: "" },
  });
  const { parseError, result, submit, isPending } = useRatingImport();
  const onImport = handleSubmit((values) => submit(values.payload));
  const importErrors = result?.errors ?? [];
  const hasImportErrors = importErrors.length > 0;

  return (
    <Card size="sm">
      <CardContent>
        <Collapsible>
          <CollapsibleTrigger className="cursor-pointer text-left text-base font-semibold text-foreground">
            Import offline ratings
          </CollapsibleTrigger>
          <CollapsibleContent>
            <ImportHint />
            <Textarea
              {...register("payload")}
              className="mt-3 min-h-32 p-2 font-mono text-xs md:text-xs"
              placeholder={PLACEHOLDER}
              rows={6}
            />
            <ImportFooter>
              <ImportStatus parseError={parseError} result={result} />
              <Button
                isLoading={isPending}
                size="sm"
                onClick={() => {
                  void onImport();
                }}
              >
                Import ratings
              </Button>
            </ImportFooter>
            {hasImportErrors && <ImportErrors errors={importErrors} />}
          </CollapsibleContent>
        </Collapsible>
      </CardContent>
    </Card>
  );
}
