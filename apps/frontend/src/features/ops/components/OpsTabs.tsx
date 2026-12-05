import { TabBar } from "@/shared/components/ui/TabBar";
import { usePathname } from "@/shared/router";

const TABS = [
  { href: "/admin/ops", label: "Overview" },
  { href: "/admin/ops/jobs", label: "Jobs" },
  { href: "/admin/ops/runs", label: "Experiment runs" },
];

/** Operations' three pages: whether work is being run, the jobs, and the experiment runs. */
export function OpsTabs() {
  const pathname = usePathname();
  const tabs = TABS.map((tab) => ({ ...tab, active: pathname === tab.href }));
  return <TabBar label="Operations" tabs={tabs} />;
}
