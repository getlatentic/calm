import { Link } from "@/shared/router";

import { Tabs, TabsList, TabsTrigger } from "./tabs";

export type TabItem = {
  href: string;
  label: string;
  active: boolean;
  /** Shown on hover. */
  hint?: string;
  /** A little more space before this tab, where one group of tabs gives way to the next. */
  gapBefore?: boolean;
};

/** A page's tabs as links: shadcn's Tabs, each tab opening its own page. */
export function TabBar({ tabs, label }: { tabs: TabItem[]; label: string }) {
  const active = tabs.find((tab) => tab.active)?.href ?? null;
  const items = tabs.map((tab) => ({
    ...tab,
    ariaCurrent: tab.active ? ("page" as const) : undefined,
    className: tab.gapBefore ? "flex-none px-3 no-underline ml-3" : "flex-none px-3 no-underline ",
  }));
  return (
    <Tabs value={active} className="overflow-x-auto">
      <TabsList aria-label={label} className="min-w-max">
        {items.map((tab) => (
          <TabsTrigger
            key={tab.href}
            value={tab.href}
            nativeButton={false}
            render={<Link href={tab.href} title={tab.hint} aria-current={tab.ariaCurrent} />}
            className={tab.className}
          >
            {tab.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
