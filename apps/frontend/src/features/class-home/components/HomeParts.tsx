import type { ReactNode, Ref } from "react";

export function HomeLayout({ scope, children }: { scope: Ref<HTMLDivElement>; children: ReactNode }) {
  return (
    <div ref={scope} className="mx-auto flex w-full max-w-2xl flex-col gap-6 pt-6 sm:pt-14">
      {children}
    </div>
  );
}

export function HomeHeading({ title, children }: { title: string; children: ReactNode }) {
  return (
    <header data-home="head" className="flex flex-col gap-1.5 sm:items-center sm:text-center">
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
  name: "ideas" | "waiting";
  heading: string;
  children: ReactNode;
}) {
  const headingId = `${name}-heading`;
  return (
    <section data-home={name} aria-labelledby={headingId} className="flex flex-col gap-2">
      <h2 id={headingId} className="text-sm font-medium text-muted-foreground">
        {heading}
      </h2>
      {children}
    </section>
  );
}

export function AskLayout({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-2">{children}</div>;
}

export function AskProblem({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="px-1 text-sm text-destructive">
      {children}
    </p>
  );
}

export function LessonChoice({ children }: { children: ReactNode }) {
  return (
    <div role="group" aria-label="Which lesson?" className="flex flex-col gap-2 px-1">
      <p className="text-sm text-muted-foreground">Which lesson?</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}
