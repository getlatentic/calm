import type { ReactNode } from "react";

import { Panel } from "./Panel";

/** A page whose whole body is one card: a loading line, a not-found notice or an error. */
export function MessagePage({ children, spaced }: { children: ReactNode; spaced?: boolean }) {
  const panelClass = spaced ? "space-y-2" : undefined;
  return (
    <main className="w-full py-4">
      <Panel className={panelClass}>{children}</Panel>
    </main>
  );
}
