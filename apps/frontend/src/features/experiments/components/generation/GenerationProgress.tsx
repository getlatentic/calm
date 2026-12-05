import type { SyntheticProgressEvent } from "../../lib/experiments";

import { progressView } from "../../lib/generationProgress";

/** The live per-condition progress of a running generation. */
export function GenerationProgress({ progress }: { progress: null | SyntheticProgressEvent | undefined }) {
  const { hasBar, barWidth, countLabel, message } = progressView(progress);
  return (
    <div className="space-y-1">
      {hasBar && (
        <div className="h-1.5 w-full overflow-hidden rounded-none bg-muted">
          <div className="h-full bg-primary transition-[width]" style={{ width: barWidth }} />
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        {countLabel}
        {message}
      </p>
    </div>
  );
}
