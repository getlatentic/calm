/** One page of a list from the API, and how many rows there are in all. */
export type Page<Row> = { items: Row[]; total: number; page: number; page_size: number };

/** Rows per page in a paged table: few enough that the table and its pager fit on one screen. */
export const PAGE_SIZE = 10;
