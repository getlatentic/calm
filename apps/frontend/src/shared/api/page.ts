/** One page of a list from the API, and how many rows there are in all. */
export type Page<Row> = { items: Row[]; page: number; page_size: number; total: number; };

/** Rows per page from the API; the table scrolls them within the screen, rendering only those in view. */
export const PAGE_SIZE = 50;
