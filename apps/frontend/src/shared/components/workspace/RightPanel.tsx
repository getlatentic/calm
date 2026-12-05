import { useId, type ReactNode } from "react";

import { EmptyNeeds, NeedsActions, NeedsHeading, NeedsLayout, PanelLayout, PanelTab, TabBar, TabPanel } from "./PanelParts";
import { panelTabs } from "./panelTabs";
import { OPEN_AGENT_EVENT, useRightPanelTab, type PanelTabName } from "./useRightPanelTab";

export { OPEN_AGENT_EVENT };

export type NeedsItem = {
  id: string;
  title: string;
  detail?: string;
  /** Anything the decision needs the teacher to see first: checks, a before and after. */
  body?: ReactNode;
  /** The buttons. At most one is primary. A function gets to send the teacher to the agent. */
  actions?: ReactNode | ((panel: { openAgent: () => void }) => ReactNode);
};

function NeedsCard({
  item,
  openAgent,
}: {
  item: NeedsItem;
  openAgent: () => void;
}) {
  const hasActions = Boolean(item.actions);
  const actions = typeof item.actions === "function" ? item.actions({ openAgent }) : item.actions;
  return (
    <NeedsLayout>
      <NeedsHeading title={item.title} detail={item.detail} />
      {item.body}
      {hasActions && <NeedsActions>{actions}</NeedsActions>}
    </NeedsLayout>
  );
}

function NeedsList({ needs, openAgent }: { needs: NeedsItem[]; openAgent: () => void }) {
  if (needs.length === 0) return <EmptyNeeds>Nothing is waiting for you here.</EmptyNeeds>;
  return <>{needs.map((item) => <NeedsCard key={item.id} item={item} openAgent={openAgent} />)}</>;
}

function TabContent({ name, agent, needs, openAgent }: { name: PanelTabName; agent: ReactNode; needs: NeedsItem[]; openAgent: () => void }) {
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
  needs: NeedsItem[];
  agent: ReactNode;
  defaultTab?: PanelTabName;
}) {
  const { tab, setTab } = useRightPanelTab(defaultTab);
  const id = useId();
  const tabs = panelTabs({ needsCount: needs.length, tab, idPrefix: id });
  const openAgent = () => setTab("agent");

  return (
    <PanelLayout>
      <TabBar>
        {tabs.map((item) => (
          <PanelTab key={item.name} id={item.tabId} controls={item.panelId} selected={item.selected} onSelect={() => setTab(item.name)}>
            {item.label}
          </PanelTab>
        ))}
      </TabBar>
      {tabs.map((item) => (
        <TabPanel key={item.name} id={item.panelId} labelledBy={item.tabId} hidden={item.hidden}>
          <TabContent name={item.name} agent={agent} needs={needs} openAgent={openAgent} />
        </TabPanel>
      ))}
    </PanelLayout>
  );
}
