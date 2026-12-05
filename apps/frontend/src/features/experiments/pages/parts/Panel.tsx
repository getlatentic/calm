import type { ReactNode } from "react";

import { Card, CardContent } from "@/shared/components/ui/card";

/** A card holding one block of content. `className` styles the content, `cardClassName` the card. */
export function Panel({
  children,
  className,
  cardClassName,
  size,
}: {
  cardClassName?: string;
  children: ReactNode;
  className?: string;
  size?: "default" | "sm";
}) {
  return (
    <Card className={cardClassName} size={size}>
      <CardContent className={className}>{children}</CardContent>
    </Card>
  );
}
