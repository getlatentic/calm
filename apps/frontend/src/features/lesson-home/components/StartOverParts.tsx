import type { ReactNode } from "react";

import { Panel } from "@/shared/components/ui/Panel";
import { TextButton } from "@/shared/components/ui/TextButton";

/** The quiet link that opens the start-over warning. */
export function StartOverLink({ onClick }: { onClick: () => void }) {
  return (
    <TextButton className="self-start" tone="quiet" onClick={onClick}>
      Start this lesson over
    </TextButton>
  );
}

/** The warning box: what would be cleared, and the buttons that decide. */
export function StartOverPanel({ children }: { children: ReactNode }) {
  return (
    <Panel label="Start this lesson over">
      <h2 className="text-sm font-semibold text-foreground">Start this lesson over</h2>
      {children}
    </Panel>
  );
}
