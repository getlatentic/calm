/**
 * What a data table shows, decided once from its query: still loading, failed, nothing to
 * show, or rows. A table renders exactly one of these, never two at once. Rows already on
 * screen stay when a later refresh fails; the error is for a list that never loaded.
 */
export type TableView<Row> =
  | { message: string; state: "empty" }
  | { message: string; state: "error" }
  | { rows: Row[]; state: "rows" }
  | { state: "loading" };

export function tableView<Row>(
  query: { isError: boolean; isLoading: boolean; rows: Row[] | undefined },
  messages: { empty: string; error?: string },
): TableView<Row> {
  if (query.isLoading) {
    return { state: "loading" };
  }
  if (query.rows?.length) {
    return { state: "rows", rows: query.rows };
  }
  if (query.isError) {
    return { state: "error", message: messages.error ?? "This list did not load. Refresh to try again." };
  }
  return { state: "empty", message: messages.empty };
}
