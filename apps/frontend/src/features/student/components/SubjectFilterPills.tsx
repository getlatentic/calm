"use client";

import { twMerge } from "tailwind-merge";

import { SubjectFilterOption } from "@/features/student/lib/studentLessons";

type SubjectFilterPillsProps = {
  options: SubjectFilterOption[];
  active: string;
  onSelect: (value: string) => void;
};

export default function SubjectFilterPills({
  options,
  active,
  onSelect,
}: SubjectFilterPillsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {options.map((option) => {
        const isActive = active === option.value;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onSelect(option.value)}
            className={twMerge(
              "rounded-none border px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] transition",
              isActive
                ? "border-[color:var(--accent)] bg-[color:var(--accent-soft)] text-[color:var(--accent-deep)]"
                : "border-[color:var(--line)] text-[color:var(--muted)] hover:text-[color:var(--ink)]"
            )}
          >
            {option.label} ({option.count})
          </button>
        );
      })}
    </div>
  );
}
