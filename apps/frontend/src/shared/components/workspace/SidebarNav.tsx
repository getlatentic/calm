import { ChevronRightIcon } from "lucide-react";

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/shared/components/ui/collapsible";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/shared/components/ui/sidebar";
import { assertNever } from "@/shared/lib/assertNever";
import { Link } from "@/shared/router";

import { type GroupView, groupViews } from "./navGroupView";
import { rowKind } from "./sidebarRow";

export type NavItem = {
  active?: boolean;
  /** A small trailing count. */
  count?: number;
  /** Shown but not openable yet. */
  disabled?: boolean;
  /** Present for a page link. Absent for an item that acts (switching class). */
  href?: string;
  label: string;
  onSelect?: () => void;
  /** Marks that something waits for the teacher behind this row. */
  waiting?: boolean;
  /** Marks that the agent is writing what this row opens. */
  working?: boolean;
};

/** A group of rows under a heading; a `folded` group shows only its heading until opened, or while a page in it is. */
export type NavGroup = { folded?: boolean; heading?: string; items: NavItem[]; };

function RowButton({ item }: { item: NavItem }) {
  const row = rowKind(item);
  const ariaCurrent = item.active ? "page" : undefined;
  switch (row.kind) {
    case "action":
      return <SidebarMenuButton onClick={item.onSelect}>{item.label}</SidebarMenuButton>;
    case "disabled":
      return (
        <SidebarMenuButton disabled aria-disabled="true" render={<span />}>
          {item.label}
        </SidebarMenuButton>
      );
    case "link":
      return (
        <SidebarMenuButton aria-current={ariaCurrent} isActive={item.active} render={<Link href={row.href} />}>
          {item.label}
        </SidebarMenuButton>
      );
    default:
      return assertNever(row);
  }
}

function WaitingDot() {
  return <span aria-hidden="true" className="size-2 rounded-full bg-primary" />;
}

function Item({ item }: { item: NavItem }) {
  const countLabel = item.count === 0 ? null : (item.count ?? null);
  const marked = countLabel !== null || item.waiting === true;
  return (
    <SidebarMenuItem>
      <RowButton item={item} />
      {marked && (
        <SidebarMenuBadge className="gap-1.5">
          {item.waiting && <WaitingDot />}
          {countLabel}
        </SidebarMenuBadge>
      )}
    </SidebarMenuItem>
  );
}

function Rows({ items }: { items: NavItem[] }) {
  return (
    <SidebarGroupContent>
      <SidebarMenu>
        {items.map((item) => (
          <Item key={item.label} item={item} />
        ))}
      </SidebarMenu>
    </SidebarGroupContent>
  );
}

/** A group that keeps out of the way: its heading opens it. */
function FoldedGroup({ group }: { group: NavGroup }) {
  const openByDefault = group.items.some((item) => item.active);
  return (
    <Collapsible
      defaultOpen={openByDefault}
      render={<SidebarGroup />}
    >
      <SidebarGroupLabel
        className="group/fold w-full cursor-pointer justify-between hover:text-sidebar-foreground"
        render={<CollapsibleTrigger />}
      >
        {group.heading}
        <ChevronRightIcon
          aria-hidden="true"
          className="transition-transform group-data-[panel-open]/fold:rotate-90"
        />
      </SidebarGroupLabel>
      <CollapsibleContent>
        <Rows items={group.items} />
      </CollapsibleContent>
    </Collapsible>
  );
}

function GroupSection({ view }: { view: GroupView }) {
  switch (view.kind) {
    case "folded":
      return <FoldedGroup group={view.group} />;
    case "open":
      return (
        <SidebarGroup>
          {view.hasHeading && <SidebarGroupLabel>{view.group.heading}</SidebarGroupLabel>}
          <Rows items={view.group.items} />
        </SidebarGroup>
      );
    default:
      return assertNever(view);
  }
}

/** The sidebar's navigation as shadcn sidebar groups: a label, then one row per page or class. */
export function SidebarNav({
  groups,
  label,
}: {
  groups: NavGroup[];
  label: string;
}) {
  const views = groupViews(groups);
  return (
    <nav aria-label={label}>
      {views.map((view) => (
        <GroupSection key={view.key} view={view} />
      ))}
    </nav>
  );
}
