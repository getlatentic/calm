import type { LucideIcon } from "lucide-react";

import { ClipboardListIcon, FileTextIcon, ListChecksIcon, NotebookTextIcon, PresentationIcon } from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  plan: ClipboardListIcon,
  "class-test": ListChecksIcon,
  "slide-deck": PresentationIcon,
  "lesson-note": NotebookTextIcon,
};

/** The icon for what an idea makes: a plan, or a material type; any other type, a page. */
export function MakingIcon({ making }: { making: string }) {
  const Icon = ICONS[making] ?? FileTextIcon;
  return <Icon aria-hidden="true" />;
}
