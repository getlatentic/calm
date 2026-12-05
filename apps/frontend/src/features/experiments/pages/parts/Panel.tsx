import type { ReactNode } from "react";

import { Card, CardContent } from "@/shared/components/ui/card";

/** A card holding one block of content. `className` styles the content, `cardClassName` the card. */
export function Panel({
  children,
  className,
  cardClassName,
  size,
}: {
  children: ReactNode;
  className?: string;
  cardClassName?: string;
  size?: "default" | "sm";
}) {
  return (
    <Card size={size} className={cardClassName}>
      <CardContent className={className}>{children}</CardContent>
    </Card>
  );
}
