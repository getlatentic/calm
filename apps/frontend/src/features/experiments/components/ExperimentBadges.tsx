export function SandboxBadge() {
  return (
    <span
      className="inline-flex items-center rounded-none border border-warning bg-warning/10 px-2.5 py-1 text-[11px] font-semibold tracking-[0.1em] whitespace-nowrap text-warning uppercase"
      title="Sandbox experiment — throwaway/test. Excluded from the investigation rollup and real reporting."
    >
      Sandbox
    </span>
  );
}

export function RehearsedBadge() {
  return (
    <span
      className="inline-flex items-center rounded-none border border-dashed border-primary px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap text-primary"
      title="A synthetic dry run produced proxy ratings. These are excluded from reported expert results."
    >
      ⟳ Rehearsed
    </span>
  );
}
