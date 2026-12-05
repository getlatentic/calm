import type { ReactNode } from "react";

import { Link } from "@/shared/router";

type ExperimentBreadcrumbProps = {
  workspaceLabel: string;
  investigationId?: string | null;
  investigationCode?: string | null;
  experimentCode: string;
  trailingLabel?: string;
};

function Separator() {
  return <span aria-hidden>›</span>;
}

function Crumb({ children }: { children: ReactNode }) {
  return <span className="font-medium text-muted-foreground">{children}</span>;
}

function WorkspaceCrumb({
  label,
  investigationId,
  investigationCode,
}: {
  label: string;
  investigationId?: string | null;
  investigationCode?: string | null;
}) {
  const tooltip = investigationCode ?? label;
  if (!investigationId) {
    return (
      <span className="max-w-[28ch] truncate" title={label}>
        {label}
      </span>
    );
  }
  return (
    <Link
      href={`/research/investigations/${investigationId}`}
      className="max-w-[28ch] truncate hover:text-primary"
      title={tooltip}
    >
      {label}
    </Link>
  );
}

/** Studies › classroom › experiment code › the open tab or preview. */
export function ExperimentBreadcrumb({
  workspaceLabel,
  investigationId,
  investigationCode,
  experimentCode,
  trailingLabel,
}: ExperimentBreadcrumbProps) {
  return (
    <nav className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
      <Link href="/research" className="hover:text-primary">
        Studies
      </Link>
      {workspaceLabel && (
        <>
          <Separator />
          <WorkspaceCrumb
            label={workspaceLabel}
            investigationId={investigationId}
            investigationCode={investigationCode}
          />
        </>
      )}
      <Separator />
      <span
        className="max-w-[24ch] truncate font-mono text-[11px] font-semibold tracking-tight text-primary"
        title={experimentCode}
      >
        {experimentCode}
      </span>
      {trailingLabel && (
        <>
          <Separator />
          <Crumb>{trailingLabel}</Crumb>
        </>
      )}
    </nav>
  );
}
