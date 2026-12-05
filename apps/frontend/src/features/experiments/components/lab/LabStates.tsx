import { Card, CardContent } from "@/shared/components/ui/card";
import { TableSkeleton } from "@/shared/components/data-table/TableSkeleton";
import { Link } from "@/shared/router";

import type { Hypothesis } from "../../lib/experiments";

export function LabLoading({ hypothesis }: { hypothesis: Hypothesis }) {
  return (
    <main className="w-full py-8">
      <TableSkeleton label={`Loading the ${hypothesis} lab`} />
    </main>
  );
}

export function LabMissing({ hypothesis }: { hypothesis: Hypothesis }) {
  return (
    <main className="w-full py-8">
      <Card><CardContent>
        <h1 className="text-2xl font-semibold text-foreground">Experiment not found</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          We could not load the requested {hypothesis} lab.
        </p>
        <Link
          className="mt-4 inline-flex text-sm font-semibold text-primary hover:underline"
          href="/research"
        >
          Back to research
        </Link>
      </CardContent></Card>
    </main>
  );
}
