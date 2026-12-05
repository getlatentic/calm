type KeyPress = { key: string; shiftKey?: boolean };

/** Enter on its own, which sends or adds; Shift+Enter keeps its meaning of a new line. */
export const isPlainEnter = (press: KeyPress): boolean =>
  press.key === "Enter" && !press.shiftKey;

export const isEnter = (press: KeyPress): boolean => press.key === "Enter";
