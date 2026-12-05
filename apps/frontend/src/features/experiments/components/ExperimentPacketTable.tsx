import type { ReactNode } from "react";

import { Link } from "@/shared/router";

import { EvaluationPacket } from "../lib/experiments";
import { type PacketRow, packetRow } from "../lib/packetRow";
import { Note } from "./ExperimentText";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";

const PILL = "inline-flex rounded-none px-2.5 py-0.5 text-[11px]";

function Dash() {
  return <span className="text-muted-foreground">—</span>;
}

function StatusLabel({ children }: { children: ReactNode }) {
  return (
    <span className={`${PILL} bg-success/10 font-semibold uppercase tracking-[0.06em] text-success`}>
      {children}
    </span>
  );
}

function ConditionLabel({ children }: { children: ReactNode }) {
  return <span className={`${PILL} bg-accent font-semibold text-primary`}>{children}</span>;
}

function FocalCaseLabel({ children }: { children: ReactNode }) {
  return (
    <span className={`${PILL} border border-border font-medium text-muted-foreground`}>
      {children}
    </span>
  );
}

function PacketName({ row }: { row: PacketRow }) {
  return (
    <>
      <div className="font-medium text-foreground" title={row.packetId}>
        {row.packetCode}
      </div>
      <div className="font-mono text-xs text-muted-foreground">{row.shortId}</div>
    </>
  );
}

function PackLink({ href }: { href: string | null }) {
  if (!href) return <span className="text-xs text-muted-foreground">—</span>;
  return (
    <Link href={href} className="text-xs font-semibold text-primary hover:underline">
      Open pack →
    </Link>
  );
}

type ExperimentPacketTableProps = {
  packets: EvaluationPacket[];
  /** Base href for per-condition pack preview links (e.g. `/research/experiments/{id}`). */
  experimentBaseHref?: string;
};

function ConditionCell({ code }: { code: string | null }) {
  if (!code) return <Dash />;
  return <ConditionLabel>{code}</ConditionLabel>;
}

function FocalCaseCell({ focalCaseType }: { focalCaseType: string | null }) {
  if (!focalCaseType) return <Dash />;
  return <FocalCaseLabel>{focalCaseType}</FocalCaseLabel>;
}

function PacketTableRow({ row }: { row: PacketRow }) {
  return (
    <TableRow>
      <TableCell>
        <PacketName row={row} />
      </TableCell>
      <TableCell>
        <StatusLabel>{row.status}</StatusLabel>
      </TableCell>
      <TableCell>
        <ConditionCell code={row.conditionCode} />
      </TableCell>
      <TableCell>
        <FocalCaseCell focalCaseType={row.focalCaseType} />
      </TableCell>
      <TableCell className="text-right">
        <PackLink href={row.previewHref} />
      </TableCell>
    </TableRow>
  );
}

/**
 * Evaluation packets exported for the selected execution, in a table
 * (design-system `.tbl` style). Each row drills into its condition's pack
 * preview so the researcher can actually go somewhere from it.
 */
export function ExperimentPacketTable({ packets, experimentBaseHref }: ExperimentPacketTableProps) {
  const rows = packets.map((packet) => packetRow(packet, experimentBaseHref));
  if (rows.length === 0) {
    return <Note>No packets have been exported for this execution yet.</Note>;
  }

  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow className="font-medium text-muted-foreground">
            <TableHead>Packet</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Condition</TableHead>
            <TableHead>Focal case</TableHead>
            <TableHead className="text-right">Action</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <PacketTableRow key={row.packetId} row={row} />
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
