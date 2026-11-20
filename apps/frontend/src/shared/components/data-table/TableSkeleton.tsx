import { Skeleton } from "@/shared/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";

/**
 * A table's shape while its rows load: the real headers when they are known, grey bars for the
 * cells. Screen readers hear the label, not the bars.
 */
export function TableSkeleton({
  label,
  headers,
  columns = headers?.length ?? 4,
  rows = 5,
}: {
  label: string;
  headers?: string[];
  columns?: number;
  rows?: number;
}) {
  return (
    <div role="status" aria-label={label}>
      <Table aria-hidden="true">
        {headers ? (
          <TableHeader>
            <TableRow>
              {headers.map((header) => (
                <TableHead key={header}>{header}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
        ) : null}
        <TableBody>
          {Array.from({ length: rows }, (_, row) => (
            <TableRow key={row}>
              {Array.from({ length: columns }, (_, column) => (
                <TableCell key={column}>
                  <Skeleton className="h-4 w-full max-w-40" />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
