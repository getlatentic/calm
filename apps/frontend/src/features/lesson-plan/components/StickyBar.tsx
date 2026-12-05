import type { ReactNode } from "react";

import { BodyText } from "@/shared/components/ui/Text";
import { cn } from "@/shared/lib/utils";

/** The bar that stays at the foot of a form: a line of status, then the buttons. */
export function StickyBar({
  status,
  inset = false,
  children,
}: {
  status: ReactNode;
  /** Pulls the bar out past the form's own padding. */
  inset?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "sticky bottom-0 flex items-center gap-3 border border-input bg-card px-4 py-3",
        inset && "-mx-1",
      )}
    >
      <BodyText className="flex-1">{status}</BodyText>
      {children}
    </div>
  );
}
