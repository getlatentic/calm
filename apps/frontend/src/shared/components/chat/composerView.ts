const STOP_LOOK = {
  quiet: { variant: "outline", size: "icon-xs", className: "rounded-full" },
  loud: {
    variant: "default",
    size: "icon-sm",
    className: "rounded-full bg-foreground text-background hover:bg-foreground/85",
  },
} as const;

/** The stop button steps aside, smaller, once words are typed and Send takes the round button. */
export const stopLook = (typed: boolean) => (typed ? STOP_LOOK.quiet : STOP_LOOK.loud);

/** What the message box offers, given the words typed, its hint, and whether the agent is working. */
export function composerView(input: { hint: null | string; value: string; working: boolean }) {
  const typed = input.value.trim().length > 0;
  return {
    typed,
    showHint: typed && Boolean(input.hint),
    showStop: input.working,
    showSend: typed || !input.working,
    sendVariant: typed ? ("default" as const) : ("secondary" as const),
    sendDisabled: !typed,
  };
}
