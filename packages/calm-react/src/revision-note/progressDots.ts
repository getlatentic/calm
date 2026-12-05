export type DotState = "ahead" | "current" | "done";

/** A progress dot's state: the section being read, one already read, or one still to come. */
export function dotState(dotIndex: number, current: number): DotState {
  if (dotIndex === current) {
    return "current";
  }
  return dotIndex < current ? "done" : "ahead";
}
