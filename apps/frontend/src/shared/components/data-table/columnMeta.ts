import "@tanstack/react-table";

declare module "@tanstack/react-table" {
  // TanStack's own declaration names both type parameters, so they are kept here unused.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData, TValue> {
    /** Classes for the column's header and cells alike: a width, an alignment. */
    className?: string;
    /** Classes for the body cells only: the text's colour, weight or face. */
    cellClassName?: string;
  }
}
