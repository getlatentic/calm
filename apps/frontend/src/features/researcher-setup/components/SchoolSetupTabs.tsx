import { Link } from "@/shared/router";

import { SchoolSetupTab } from "../types";

type SchoolSetupTabsProps = {
  activeTab: SchoolSetupTab;
  schoolId: string;
};

const tabs: { id: SchoolSetupTab; label: string }[] = [
  { id: "details", label: "Details" },
  { id: "classes", label: "Classes" },
  { id: "learners", label: "Learners" },
];

function TabLink({ href, active, children }: { href: string; active: boolean; children: string }) {
  const state = active
    ? "border-primary text-foreground"
    : "border-transparent text-muted-foreground hover:text-foreground";
  return (
    <Link href={href} className={`-mb-px border-b-2 pb-2 font-medium transition-colors ${state}`}>
      {children}
    </Link>
  );
}

/** Path-segment sub-navigation for a school's setup sections (underline-active). */
export function SchoolSetupTabs({ activeTab, schoolId }: SchoolSetupTabsProps) {
  const links = tabs.map((tab) => ({
    ...tab,
    href: `/admin/schools/${schoolId}/${tab.id}`,
    active: activeTab === tab.id,
  }));
  return (
    <nav className="flex flex-wrap gap-6 border-b border-border text-sm">
      {links.map((tab) => (
        <TabLink key={tab.id} href={tab.href} active={tab.active}>
          {tab.label}
        </TabLink>
      ))}
    </nav>
  );
}
