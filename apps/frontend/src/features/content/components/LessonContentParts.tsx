import type { ReactNode } from "react";

import { Eyebrow } from "@/shared/components/ui/Eyebrow";

export function SectionHeading({ title, lede }: { lede: string; title: string; }) {
  return (
    <header className="space-y-1">
      <Eyebrow>{title}</Eyebrow>
      <p className="text-sm text-muted-foreground">{lede}</p>
    </header>
  );
}

export function MaterialList({ children }: { children: ReactNode }) {
  return <ul className="space-y-3">{children}</ul>;
}
