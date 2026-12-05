import type { ReactNode } from "react";

import { ListPage } from "@/shared/components/data-table/ListPage";
import { PageHeader } from "@/shared/components/layouts/PageHeader";

import { OpsTabs } from "../components/OpsTabs";

/** An Operations page: its heading and the three tabs, a filter if it has one, then the page. */
export function OpsLayout({ lede, toolbar, children }: { children: ReactNode; lede: string; toolbar?: ReactNode; }) {
  return (
    <ListPage
      header={
        <div className="flex shrink-0 flex-col gap-4">
          <PageHeader lede={lede} title="Operations" />
          <OpsTabs />
        </div>
      }
      toolbar={toolbar}
    >
      {children}
    </ListPage>
  );
}
