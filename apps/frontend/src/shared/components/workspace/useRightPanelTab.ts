import { useEffect, useState } from "react";

/** Dispatch on `window` to bring the Agent tab forward, for example to start a message. */
export const OPEN_AGENT_EVENT = "open-agent-panel";

export type PanelTabName = "needs" | "agent";

/** Which tab of the right panel is forward: the one chosen, or the agent when something asks for it. */
export function useRightPanelTab(initial: PanelTabName) {
  const [tab, setTab] = useState<PanelTabName>(initial);
  useEffect(() => {
    const open = () => setTab("agent");
    window.addEventListener(OPEN_AGENT_EVENT, open);
    return () => window.removeEventListener(OPEN_AGENT_EVENT, open);
  }, []);
  return { tab, setTab };
}
