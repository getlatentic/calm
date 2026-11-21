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
import { Link } from "@/shared/router";

export type NavItem = {
  label: string;
  /** Present for a page link. Absent for an item that acts (switching class). */
  href?: string;
  onSelect?: () => void;
  active?: boolean;
  /** Shown but not openable yet. */
  disabled?: boolean;
  /** A small trailing count. */
  count?: number;
  /** Marks that something waits for the teacher behind this row. */
  waiting?: boolean;
  /** Marks that the agent is writing what this row opens. */
  working?: boolean;
};

/** A group of rows under a heading; a `folded` group shows only its heading until opened, or while a page in it is. */
export type NavGroup = { heading?: string; items: NavItem[]; folded?: boolean };

function Item({ item }: { item: NavItem }) {
  const marked = item.count || item.waiting;
  return (
    <SidebarMenuItem>
      {item.disabled ? (
        <SidebarMenuButton aria-disabled="true" disabled render={<span />}>
          {item.label}
        </SidebarMenuButton>
      ) : item.href ? (
        <SidebarMenuButton
          isActive={item.active}
          aria-current={item.active ? "page" : undefined}
          render={<Link href={item.href} />}
        >
          {item.label}
        </SidebarMenuButton>
      ) : (
        <SidebarMenuButton onClick={item.onSelect}>
          {item.label}
        </SidebarMenuButton>
      )}
      {marked ? (
        <SidebarMenuBadge className="gap-1.5">
          {item.waiting ? (
            <span
              aria-hidden="true"
              className="size-2 rounded-full bg-primary"
            />
          ) : null}
          {item.count ? item.count : null}
        </SidebarMenuBadge>
      ) : null}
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
  return (
    <Collapsible
      defaultOpen={group.items.some((item) => item.active)}
      render={<SidebarGroup />}
    >
      <SidebarGroupLabel
        render={<CollapsibleTrigger />}
        className="group/fold w-full cursor-pointer justify-between hover:text-sidebar-foreground"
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

/** The sidebar's navigation as shadcn sidebar groups: a label, then one row per page or class. */
export function SidebarNav({
  groups,
  label,
}: {
  groups: NavGroup[];
  label: string;
}) {
  return (
    <nav aria-label={label}>
      {groups.map((group, index) =>
        group.folded && group.heading ? (
          <FoldedGroup key={group.heading} group={group} />
        ) : (
          <SidebarGroup key={group.heading ?? index}>
            {group.heading ? (
              <SidebarGroupLabel>{group.heading}</SidebarGroupLabel>
            ) : null}
            <Rows items={group.items} />
          </SidebarGroup>
        ),
      )}
    </nav>
  );
}
