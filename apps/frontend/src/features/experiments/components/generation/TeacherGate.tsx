import type { ReactNode } from "react";

import { Link } from "@/shared/router";

type TeacherGateProps = { accepted: boolean; baseHref: string };

function GateBox({ children }: { children: ReactNode }) {
  return <div className="border border-border bg-muted/40 px-3 py-2 text-sm">{children}</div>;
}

/** H1's C4 gate: the class-level pack the teacher must accept. */
export function TeacherGate({ accepted, baseHref }: TeacherGateProps) {
  if (accepted) {
    return (
      <GateBox>
        <p className="text-emerald-800">✓ Teacher accepted the class-level pack (C4).</p>
      </GateBox>
    );
  }
  return (
    <GateBox>
      <p className="text-foreground">
        <span className="font-semibold text-primary">Teacher gate (C4):</span>{" "}
        the class-level pack is awaiting teacher review.{" "}
        <Link className="font-semibold text-primary hover:underline" href={`${baseHref}/results`}>
          Open review →
        </Link>
      </p>
    </GateBox>
  );
}
