import { Skeleton } from "@/shared/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";

const range = (length: number) => Array.from({ length }, (_, index) => index);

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
  const hasHeaders = Boolean(headers);
  return (
    <div role="status" aria-label={label}>
      <Table aria-hidden="true">
        {hasHeaders && (
          <TableHeader>
            <TableRow>
              {headers?.map((header) => (
                <TableHead key={header}>{header}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
        )}
        <TableBody>
          {range(rows).map((row) => (
            <TableRow key={row}>
              {range(columns).map((column) => (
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
