import type { ComponentProps, ReactNode, Ref } from "react";

import { Item, ItemGroup } from "@/shared/components/ui/item";
import { cn } from "@/shared/lib/utils";

export function HomeLayout({ scope, children }: { children: ReactNode; scope: Ref<HTMLDivElement> }) {
  return (
    <div ref={scope} className="mx-auto flex w-full max-w-2xl flex-col gap-6 pt-6 sm:pt-14">
      {children}
    </div>
  );
}

export function HomeHeading({ title, children }: { children: ReactNode; title: string }) {
  return (
    <header className="flex flex-col gap-1.5 sm:items-center sm:text-center" data-home="head">
      <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{title}</h1>
      <p className="text-sm text-muted-foreground">{children}</p>
    </header>
  );
}

export function HomeSection({
  name,
  heading,
  children,
}: {
  children: ReactNode;
  heading: string;
  name: "chats" | "ideas" | "waiting";
}) {
  const headingId = `${name}-heading`;
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2" data-home={name}>
      <h2 className="text-sm font-semibold text-foreground" id={headingId}>
        {heading}
      </h2>
      {children}
    </section>
  );
}

export function AskLayout({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-2">{children}</div>;
}

export function AskProblem({ id, children }: { children: ReactNode; id: string }) {
  return (
    <p className="px-1 text-sm text-destructive" id={id} role="alert">
      {children}
    </p>
  );
}

export function LessonChoice({ children }: { children: ReactNode }) {
  return (
    <div aria-label="Which lesson?" className="flex flex-col gap-2 px-1" role="group">
      <p className="text-sm text-muted-foreground">Which lesson?</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

/** The ask field on a tinted frame, so the one thing to do on Home stands out. */
export function AskFrame({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl bg-accent p-2">{children}</div>;
}

/** Rows in one bordered card, a line between each. */
export function HomeRows({ children }: { children: ReactNode }) {
  return (
    <ItemGroup className="gap-0 overflow-hidden rounded-xl border bg-card has-data-[size=sm]:gap-0">
      {children}
    </ItemGroup>
  );
}

/** One row of ``HomeRows``: the whole row is the link. */
export function HomeRow({ className, ...props }: ComponentProps<typeof Item>) {
  return (
    <Item
      className={cn(
        "rounded-none border-0 border-b border-border px-3 last:border-b-0 focus-visible:ring-inset",
        className,
      )}
      size="sm"
      {...props}
    />
  );
}

/** A row's icon on a pale blue square. */
export const ROW_ICON = "size-8 rounded-md bg-accent text-accent-foreground";
