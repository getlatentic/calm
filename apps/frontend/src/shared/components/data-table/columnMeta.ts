import "@tanstack/react-table";

declare module "@tanstack/react-table" {
  // TanStack's own declaration names both type parameters, so they are kept here unused.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData, TValue> {
    /** Classes for this column's cells, header and body alike: a width, an alignment. */
    className?: string;
  }
}
