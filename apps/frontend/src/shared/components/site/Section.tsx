import type { ReactNode } from "react";

/** A landing section: a heading, an optional line under it, and its content. */
export function Section({
  id,
  title,
  lede,
  tinted = false,
  children,
}: {
  id?: string;
  title: string;
  lede?: string;
  tinted?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className={`scroll-mt-16 border-t border-border ${tinted ? "bg-card" : ""}`}
    >
      <div className="mx-auto w-full max-w-[1200px] px-4 py-[clamp(48px,7vw,88px)] sm:px-6">
        <h2 className="max-w-[24ch] text-[clamp(28px,3.2vw,36px)] font-semibold leading-tight tracking-[-0.025em] text-foreground">
          {title}
        </h2>
        {lede ? <p className="mt-3 max-w-[60ch] text-lg leading-relaxed text-muted-foreground">{lede}</p> : null}
        <div className="mt-10">{children}</div>
      </div>
    </section>
  );
}
