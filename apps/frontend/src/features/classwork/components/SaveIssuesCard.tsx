import { Card, CardContent } from "@/shared/components/ui/card";

export function SaveIssuesCard({ issues }: { issues: string[] }) {
  return (
    <Card as="section" className="border border-warning/30 bg-warning/30">
      <CardContent>
        <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-warning">
          Before you can save
        </h2>
        <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          {issues.map((issue) => (
            <li key={issue}>{issue}</li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
