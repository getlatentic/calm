import type { ReactNode } from "react";

import { ResearchShell } from "@/shared/components/layouts/ResearchShell";

export default function ResearchLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return <ResearchShell>{children}</ResearchShell>;
}
