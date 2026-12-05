import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { SourceAuditDescriptives } from "../../lib/experiments";
import { AUDIT_CRITERION_LABELS, CHART, labelFor } from "./chartTheme";

/** Source-grounding audit pass/partial/fail proportions per criterion (stacked). */
export function SourceGroundingChart({ audit }: { audit: SourceAuditDescriptives }) {
  if (!audit || audit.n_ratings === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        No source-grounding ratings yet (C2–C4 audit).
      </p>
    );
  }
  const data = Object.entries(audit.criteria).map(([criterion, counts]) => {
    const total = counts.pass + counts.partial + counts.fail || 1;
    return {
      criterion: labelFor(AUDIT_CRITERION_LABELS, criterion),
      Pass: Math.round((100 * counts.pass) / total),
      Partial: Math.round((100 * counts.partial) / total),
      Fail: Math.round((100 * counts.fail) / total),
    };
  });
  return (
    <ResponsiveContainer height={240} width="100%">
      <BarChart data={data} layout="vertical" margin={{ top: 8, right: 8, bottom: 4, left: 24 }}>
        <CartesianGrid horizontal={false} stroke={CHART.line} />
        <XAxis domain={[0, 100]} fontSize={12} stroke={CHART.muted} type="number" unit="%" />
        <YAxis dataKey="criterion" fontSize={11} stroke={CHART.muted} type="category" width={104} />
        <Tooltip formatter={(value) => `${Number(value)}%`} />
        <Legend wrapperStyle={{ fontSize: 11 }} />
        <Bar dataKey="Pass" fill={CHART.success} stackId="a" />
        <Bar dataKey="Partial" fill={CHART.warning} stackId="a" />
        <Bar dataKey="Fail" fill={CHART.danger} stackId="a" />
      </BarChart>
    </ResponsiveContainer>
  );
}
