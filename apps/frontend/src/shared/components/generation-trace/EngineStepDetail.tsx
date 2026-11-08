import { Badge } from "@/shared/components/ui/Badge";

import { EngineStep, toolLabel } from "./engineSteps";

/** One step of the content engine's agent: what it said, then each tool it called. */
export function EngineStepDetail({ step }: { step: EngineStep }) {
  return (
    <div className="space-y-3">
      {step.said ? (
        <section className="space-y-1">
          <h3 className="text-[11px] font-semibold uppercase tracking-wide text-(--muted)">
            The agent said
          </h3>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-(--ink)">{step.said}</p>
        </section>
      ) : null}
      {step.tools.map((tool, index) => {
        const failed = tool.status === "error";
        return (
          <section
            key={`${tool.name}-${index}`}
            className="space-y-2 rounded-xl border border-(--line) p-3"
          >
            <div className="flex items-center gap-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-(--accent-deep)">
                Tool · {toolLabel(tool.name)}
              </h3>
              <Badge variant={failed ? "error" : "success"}>
                {failed ? "refused" : tool.status || "done"}
              </Badge>
            </div>
            {tool.input ? (
              <details>
                <summary className="cursor-pointer text-xs font-semibold text-(--muted)">
                  What the agent sent
                </summary>
                <pre className="mt-1 max-h-60 overflow-auto whitespace-pre-wrap rounded-lg bg-(--sunken) p-2 text-[11px] text-(--ink-2)">
                  {tool.input}
                </pre>
              </details>
            ) : null}
            {tool.result ? (
              <div className="space-y-1">
                <p className="text-xs font-semibold text-(--muted)">
                  {failed ? "Why it was refused" : "What came back"}
                </p>
                <pre className="max-h-60 overflow-auto whitespace-pre-wrap rounded-lg bg-(--sunken) p-2 text-[11px] text-(--ink-2)">
                  {tool.result}
                </pre>
              </div>
            ) : null}
          </section>
        );
      })}
      {!step.said && step.tools.length === 0 ? (
        <p className="text-sm text-(--muted)">This step carried no text and no tool call.</p>
      ) : null}
    </div>
  );
}
