/** What the message box knows: what an attached material would change, and how far the chat is. */
export type ComposerState = { busy: boolean; changing: null | string; started: boolean };

const placeholderOf = ({ changing, started }: ComposerState): string => {
  if (changing) {
    return "Say what to change";
  }
  return started ? "Ask about this lesson…" : "Ask a question or make a material…";
};

/** What the message box says: what to type, and, while the agent is working, when the message goes. */
export function composerWords(state: ComposerState): { hint: null | string; placeholder: string } {
  return {
    placeholder: placeholderOf(state),
    hint: state.busy ? "Will send when the agent is done" : null,
  };
}
