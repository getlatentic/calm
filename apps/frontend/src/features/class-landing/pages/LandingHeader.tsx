/** The class's name and where the term stands. */
export function LandingHeader({ heading, subtitle }: { heading: string; subtitle: string }) {
  return (
    <header className="flex flex-col gap-1">
      <h1 className="text-2xl font-semibold text-foreground">{heading}</h1>
      <p className="text-xs text-muted-foreground">{subtitle}</p>
    </header>
  );
}
