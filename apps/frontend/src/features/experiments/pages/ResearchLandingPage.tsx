import { Link } from "@/shared/router";

import { LINK } from "@/shared/components/ui/link-style";

import { useInvestigations, usePublishedStudy } from "../hooks/useInvestigations";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";

/** Research pages that aren't a study. */
const ELSEWHERE = [
  { href: "/research/experiments", label: "All experiments" },
  { href: "/admin/schools", label: "School setup" },
  { href: "/admin/learners", label: "Study roster" },
];

/** Research home: every study, the ones still running first. A study is what you open. */
export function ResearchLandingPage() {
  const investigationsQuery = useInvestigations();
  const studyMissing = usePublishedStudy().data?.imported === false;
  const studies = [...(investigationsQuery.data ?? [])].sort(
    (a, b) => Number(a.status === "ended") - Number(b.status === "ended")
  );

  return (
    <main className="flex w-full flex-col gap-8 py-8">
      <header className="flex flex-wrap items-baseline justify-between gap-4">
        <h1 className="text-2xl font-semibold text-(--ink)">Studies</h1>
        <Link
          href="/research/investigations/new"
          className="border border-(--ink) px-3 py-1.5 text-sm font-medium text-(--ink) hover:bg-(--sunken)"
        >
          New study
        </Link>
      </header>

      {studyMissing && (
        <p className="text-sm text-(--muted)">
          The MSc study is not loaded: its experiment data was not fetched on this server.
        </p>
      )}

      {investigationsQuery.isLoading ? (
        <p className="text-sm text-(--muted)">Loading…</p>
      ) : investigationsQuery.isError ? (
        <p className="text-sm text-(--danger)">Couldn&apos;t load studies.</p>
      ) : studies.length === 0 ? (
        <p className="text-sm text-(--muted)">No studies yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Study</TableHead>
                <TableHead>Experiments</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {studies.map((study) => (
                <TableRow key={study.investigation_id}>
                  <TableCell className="align-top font-medium whitespace-normal text-(--ink)">
                    <Link href={`/research/investigations/${study.investigation_id}`} className={LINK}>
                      {study.title}
                    </Link>
                    <p className="font-mono text-xs font-normal text-(--muted)">
                      {study.investigation_code}
                    </p>
                  </TableCell>
                  <TableCell>{study.experiment_count}</TableCell>
                  <TableCell className="capitalize text-(--ink-2)">{study.status}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <p className="text-sm text-(--muted)">
        Also:{" "}
        {ELSEWHERE.map((page, index) => (
          <span key={page.href}>
            {index > 0 ? " · " : null}
            <Link href={page.href} className={LINK}>
              {page.label}
            </Link>
          </span>
        ))}
      </p>
    </main>
  );
}
