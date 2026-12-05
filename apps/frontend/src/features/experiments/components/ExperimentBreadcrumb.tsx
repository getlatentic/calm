import type { ReactNode } from "react";

import { Link } from "@/shared/router";

type ExperimentBreadcrumbProps = {
  experimentCode: string;
  investigationCode?: null | string;
  investigationId?: null | string;
  trailingLabel?: string;
  workspaceLabel: string;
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
  investigationCode?: null | string;
  investigationId?: null | string;
  label: string;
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
      className="max-w-[28ch] truncate hover:text-primary"
      href={`/research/investigations/${investigationId}`}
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
      <Link className="hover:text-primary" href="/research">
        Studies
      </Link>
      {workspaceLabel && (
        <>
          <Separator />
          <WorkspaceCrumb
            investigationCode={investigationCode}
            investigationId={investigationId}
            label={workspaceLabel}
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
