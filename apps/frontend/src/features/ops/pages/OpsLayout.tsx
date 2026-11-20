import type { ReactNode } from "react";

import { PageHeader } from "@/shared/components/layouts/PageHeader";
import { ListPage } from "@/shared/components/data-table/ListPage";

import { OpsTabs } from "../components/OpsTabs";

/** An Operations page: its heading and the three tabs, a filter if it has one, then the page. */
export function OpsLayout({ lede, toolbar, children }: { lede: string; toolbar?: ReactNode; children: ReactNode }) {
  return (
    <ListPage
      header={
        <div className="flex shrink-0 flex-col gap-4">
          <PageHeader title="Operations" lede={lede} />
          <OpsTabs />
        </div>
      }
      toolbar={toolbar}
    >
      {children}
    </ListPage>
  );
}
