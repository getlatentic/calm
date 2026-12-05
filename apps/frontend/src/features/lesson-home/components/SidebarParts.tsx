import type { ReactNode } from "react";

import { Link } from "@/shared/router";

export function SidebarColumn({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-1">{children}</div>;
}

/** The way back to the class, and the lesson's name. */
export function SidebarHeading({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-1 px-4 pt-2">{children}</div>;
}

export function LessonTitleLink({
  href,
  current,
  title,
}: {
  href: string;
  current: boolean;
  title: string;
}) {
  const ariaCurrent = current ? "page" : undefined;
  return (
    <Link
      href={href}
      aria-current={ariaCurrent}
      className="text-base font-semibold text-foreground"
    >
      {title}
    </Link>
  );
}
