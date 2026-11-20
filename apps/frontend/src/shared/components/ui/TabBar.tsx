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

/** A page's tabs as links: shadcn's line Tabs, each tab opening its own page. */
export function TabBar({ tabs, label }: { tabs: TabItem[]; label: string }) {
  const active = tabs.find((tab) => tab.active)?.href ?? null;
  return (
    <Tabs value={active} className="-mx-1 overflow-x-auto border-b border-(--line)">
      <TabsList variant="line" aria-label={label} className="min-w-max px-1">
        {tabs.map((tab) => (
          <TabsTrigger
            key={tab.href}
            value={tab.href}
            nativeButton={false}
            render={<Link href={tab.href} title={tab.hint} aria-current={tab.active ? "page" : undefined} />}
            className={`flex-none px-3 no-underline ${tab.gapBefore ? "ml-4" : ""}`}
          >
            {tab.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
