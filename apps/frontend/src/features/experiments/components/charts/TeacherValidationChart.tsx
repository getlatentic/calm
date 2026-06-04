"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { TeacherValidationCounts } from "../../lib/experiments";
import { CHART } from "./chartTheme";

/** Teacher-validation (C4 governance) decision counts. Stub until the gate is active. */
export function TeacherValidationChart({ data }: { data: TeacherValidationCounts }) {
  if (!data.available) {
    return (
      <p className="py-6 text-center text-sm text-[color:var(--muted)]">
        {data.note ?? "Teacher-validation data is not available yet."}
      </p>
    );
  }
  const rows = [
    { name: "Approved", count: data.approved },
    { name: "Regenerate", count: data.regenerate },
    { name: "Rejected", count: data.rejected },
    { name: "Approved after regen", count: data.approved_after_regeneration },
  ];
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={rows} margin={{ top: 8, right: 8, bottom: 4, left: -12 }}>
        <CartesianGrid stroke={CHART.line} vertical={false} />
        <XAxis dataKey="name" stroke={CHART.muted} fontSize={11} />
        <YAxis allowDecimals={false} stroke={CHART.muted} fontSize={12} />
        <Tooltip />
        <Bar dataKey="count" fill={CHART.info} radius={[2, 2, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
