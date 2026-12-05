import "@tanstack/react-table";

declare module "@tanstack/react-table" {
  // Module augmentation merges only with an interface, and TanStack's declaration names both type parameters.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars, @typescript-eslint/consistent-type-definitions -- the augmentation must repeat the declared type parameters in an interface
  interface ColumnMeta<TData, TValue> {
    /** Classes for the body cells only: the text's colour, weight or face. */
    cellClassName?: string;
    /** Classes for the column's header and cells alike: a width, an alignment. */
    className?: string;
  }
}
