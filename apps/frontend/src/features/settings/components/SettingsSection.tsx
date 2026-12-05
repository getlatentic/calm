import type { ReactNode } from "react";

import { Separator } from "@/shared/components/ui/separator";

/** One settings page's heading, as shadcn's settings forms have it: a title, a line on what it holds, a rule. */
export function SettingsSection({
  title,
  description,
  children,
}: {
  children: ReactNode;
  description: string;
  title: string;
}) {
  return (
    <section aria-label={title} className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-medium text-foreground">{title}</h2>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <Separator />
      {children}
    </section>
  );
}
