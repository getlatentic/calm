import { Link } from "@/shared/router";

import { Tabs, TabsList, TabsTrigger } from "./tabs";

export type TabItem = {
  active: boolean;
  /** A little more space before this tab, where one group of tabs gives way to the next. */
  gapBefore?: boolean;
  /** Shown on hover. */
  hint?: string;
  href: string;
  label: string;
};

/** A page's tabs as links: shadcn's Tabs, each tab opening its own page. */
export function TabBar({ tabs, label }: { label: string; tabs: TabItem[]; }) {
  const active = tabs.find((tab) => tab.active)?.href ?? null;
  const items = tabs.map((tab) => ({
    ...tab,
    ariaCurrent: tab.active ? ("page" as const) : undefined,
    className: tab.gapBefore ? "flex-none px-3 no-underline ml-3" : "flex-none px-3 no-underline ",
  }));
  return (
    <Tabs className="overflow-x-auto" value={active}>
      <TabsList aria-label={label} className="min-w-max">
        {items.map((tab) => (
          <TabsTrigger
            key={tab.href}
            className={tab.className}
            nativeButton={false}
            render={<Link aria-current={tab.ariaCurrent} href={tab.href} title={tab.hint} />}
            value={tab.href}
          >
            {tab.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
