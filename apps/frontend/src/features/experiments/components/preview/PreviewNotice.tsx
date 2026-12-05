import type { ReactNode } from "react";

import { Card, CardContent } from "@/shared/components/ui/card";

/** A one-card page for a preview that has no pack to show yet; `stacked` spaces a heading from its text. */
export function PreviewNotice({ stacked = false, children }: { children: ReactNode; stacked?: boolean; }) {
  const contentClass = stacked ? "space-y-2" : undefined;
  return (
    <main className="w-full py-4">
      <Card>
        <CardContent className={contentClass}>{children}</CardContent>
      </Card>
    </main>
  );
}
