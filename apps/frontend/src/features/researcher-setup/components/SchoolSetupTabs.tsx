"use client";

import Link from "next/link";

import { SchoolSetupTab } from "../types";

type SchoolSetupTabsProps = {
  activeTab: SchoolSetupTab;
  schoolId: string;
};

const tabs: Array<{ id: SchoolSetupTab; label: string }> = [
  { id: "details", label: "Details" },
  { id: "workspaces", label: "Workspaces" },
  { id: "learners", label: "Learners" },
];

/** Renders the URL-backed tab navigation for selected-school setup. */
export function SchoolSetupTabs({ activeTab, schoolId }: SchoolSetupTabsProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <Link
            key={tab.id}
            href={`/research/setup/${schoolId}?tab=${tab.id}`}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
              isActive
                ? "bg-[color:var(--accent)] text-white"
                : "border border-[color:var(--line)] text-[color:var(--ink)] hover:border-[color:var(--accent)]"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </div>
  );
}
