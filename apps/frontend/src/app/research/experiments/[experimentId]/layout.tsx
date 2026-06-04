"use client";

import type { ReactNode } from "react";
import { use } from "react";

import { ExperimentShell } from "@/features/experiments/components/ExperimentShell";

/** Wraps every experiment sub-route in the tabbed experiment shell. */
export default function ExperimentLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ experimentId: string }>;
}) {
  const { experimentId } = use(params);
  return <ExperimentShell experimentId={experimentId}>{children}</ExperimentShell>;
}
