import { type ReactNode, useId } from "react";

import {
  EmptyNeeds,
  NeedsActions,
  NeedsHeading,
  NeedsLayout,
  PanelLayout,
  PanelTab,
  TabBar,
  TabPanel,
} from "./PanelParts";
import { panelTabs } from "./panelTabs";
import { OPEN_AGENT_EVENT, type PanelTabName, useRightPanelTab } from "./useRightPanelTab";

export { OPEN_AGENT_EVENT };

export type NeedsItem = {
  /** The buttons. At most one is primary. A function gets to send the teacher to the agent. */
  actions?: ((panel: { openAgent: () => void }) => ReactNode) | ReactNode;
  /** Anything the decision needs the teacher to see first: checks, a before and after. */
  body?: ReactNode;
  detail?: string;
  id: string;
  title: string;
};

function NeedsCard({ item, openAgent }: { item: NeedsItem; openAgent: () => void }) {
  const hasActions = Boolean(item.actions);
  const actions = typeof item.actions === "function" ? item.actions({ openAgent }) : item.actions;
  return (
    <NeedsLayout>
      <NeedsHeading detail={item.detail} title={item.title} />
      {item.body}
      {hasActions && <NeedsActions>{actions}</NeedsActions>}
    </NeedsLayout>
  );
}

function NeedsList({ needs, openAgent }: { needs: NeedsItem[]; openAgent: () => void }) {
  if (needs.length === 0) {
    return <EmptyNeeds>Nothing is waiting for you here.</EmptyNeeds>;
  }
  return (
    <>
      {needs.map((item) => (
        <NeedsCard key={item.id} item={item} openAgent={openAgent} />
      ))}
    </>
  );
}

function TabContent({
  name,
  agent,
  needs,
  openAgent,
}: {
  agent: ReactNode;
  name: PanelTabName;
  needs: NeedsItem[];
  openAgent: () => void;
}) {
  return name === "agent" ? agent : <NeedsList needs={needs} openAgent={openAgent} />;
}

/**
 * The right panel. The same two tabs on every page, in this order: "Agent" (a chat about
 * the page) and "Needs you" (decisions waiting here). It opens on
 * "Needs you" only when the page itself is a decision.
 */
export function RightPanel({
  needs,
  agent,
  defaultTab = "agent",
}: {
  agent: ReactNode;
  defaultTab?: PanelTabName;
  needs: NeedsItem[];
}) {
  const { tab, setTab } = useRightPanelTab(defaultTab);
  const id = useId();
  const tabs = panelTabs({ needsCount: needs.length, tab, idPrefix: id });
  const openAgent = () => setTab("agent");

  return (
    <PanelLayout>
      <TabBar>
        {tabs.map((item) => (
          <PanelTab
            key={item.name}
            controls={item.panelId}
            id={item.tabId}
            selected={item.selected}
            onSelect={() => setTab(item.name)}
          >
            {item.label}
          </PanelTab>
        ))}
      </TabBar>
      {tabs.map((item) => (
        <TabPanel key={item.name} hidden={item.hidden} id={item.panelId} labelledBy={item.tabId}>
          <TabContent agent={agent} name={item.name} needs={needs} openAgent={openAgent} />
        </TabPanel>
      ))}
    </PanelLayout>
  );
}
