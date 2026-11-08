import { Badge } from "@/shared/components/ui/Badge";

import {
  contextChips,
  durationLabel,
  eventCompletionText,
  eventHadError,
  eventPromptText,
  eventReasoningAndOutputs,
  kindLabel,
  totalTokens,
} from "./replayPresentation";
import { EngineStepDetail } from "./EngineStepDetail";
import { engineStep, stepFailed } from "./engineSteps";
import { ReplayEvent } from "./types";
import { StructuredValue } from "./StructuredValue";

type ReplayCallDetailProps = {
  event: ReplayEvent;
  index: number;
  total: number;
};

/**
 * The focused call: one recorded LM call shown as three proximity-grouped zones —
 * meta (kind/model/cost + context), the input prompt (collapsed, on demand), and the
 * model's output split into readable reasoning + structured output fields. The raw
 * completion stays one click away at the foot so replay remains the provenance tool.
 */
export function ReplayCallDetail({
  event,
  index,
  total,
}: ReplayCallDetailProps) {
  const { reasoning, outputs } = eventReasoningAndOutputs(event);
  const chips = contextChips(event);
  const tokens = totalTokens(event);
  const step = engineStep(event);
  const errored = step ? stepFailed(step) : eventHadError(event);
  const duration = durationLabel(event);

  return (
    <article className="space-y-4 rounded-2xl border border-(--line) bg-white p-5">
      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-(--muted)">
            Call {index + 1} of {total}
          </span>
          <Badge variant={errored ? "error" : "accent"}>
            {kindLabel(event.kind)}
          </Badge>
          <span className="text-xs text-(--muted)">{event.model}</span>
          <span className="ml-auto flex items-center gap-2 text-xs text-(--muted)">
            {duration ? <span>{duration}</span> : null}
            {tokens != null ? <span>· {tokens} tok</span> : null}
          </span>
        </div>
        {chips.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {chips.map((chip) => (
              <span
                key={chip.key}
                className="rounded-none border border-(--line) px-2 py-0.5 text-[11px] text-(--muted)"
              >
                {chip.key}: {chip.value}
              </span>
            ))}
          </div>
        ) : null}
      </header>

      {step ? (
        <EngineStepDetail step={step} />
      ) : (
        <>
          <details className="rounded-xl border border-(--line) bg-(--panel)/50">
            <summary className="cursor-pointer px-3 py-2 text-xs font-semibold text-(--accent-deep)">
              Input — what the model was asked
            </summary>
            <pre className="max-h-72 overflow-auto whitespace-pre-wrap px-3 pb-3 text-[11px] text-(--muted)">
              {eventPromptText(event) || "(no prompt captured)"}
            </pre>
          </details>

          {reasoning ? (
            <section className="space-y-1">
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-(--muted)">
                Reasoning
              </h3>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-(--ink)">
                {reasoning}
              </p>
            </section>
          ) : null}

          {outputs.map((field, i) => (
            <section key={`${field.name}-${i}`} className="space-y-1">
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-(--accent-deep)">
                {field.name.replace(/_/g, " ")}
              </h3>
              <StructuredValue raw={field.content} />
            </section>
          ))}

          <details className="border-t border-(--line) pt-2">
            <summary className="cursor-pointer text-[11px] font-medium text-(--muted)">
              View raw model output
            </summary>
            <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap rounded-lg bg-(--sunken) p-2 text-[11px] text-(--ink-2)">
              {eventCompletionText(event) || "(empty)"}
            </pre>
          </details>
        </>
      )}
    </article>
  );
}
