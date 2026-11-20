import type { ReactNode } from "react";

import { AdminPageHeader } from "@/features/admin/AdminPageHeader";

import { OpsTabs } from "../components/OpsTabs";

/** An Operations page: its heading, the three tabs, then the page. */
export function OpsLayout({ lede, children }: { lede: string; children: ReactNode }) {
  return (
    <main className="flex w-full flex-col gap-6">
      <AdminPageHeader title="Operations" lede={lede} />
      <OpsTabs />
      {children}
    </main>
  );
}
