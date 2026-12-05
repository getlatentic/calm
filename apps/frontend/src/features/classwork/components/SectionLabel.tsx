import type { ReactNode } from "react";

import { labelClass } from "./classworkLabel";

export function SectionLabel({ children }: { children: ReactNode }) {
  return <p className={labelClass}>{children}</p>;
}
