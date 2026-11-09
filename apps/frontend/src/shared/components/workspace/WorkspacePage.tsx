import type { ReactNode } from "react";

/** A page inside the teacher shell: the page on the left, the right panel beside it. */
export function WorkspacePage({ children, panel }: { children: ReactNode; panel: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <main className="min-w-0 flex-1 px-8 py-6">{children}</main>
      <aside
        aria-label="Needs you and agent"
        className="w-full shrink-0 border-t border-(--line) bg-(--surface) lg:w-[360px] lg:border-l lg:border-t-0"
      >
        {panel}
      </aside>
    </div>
  );
}
