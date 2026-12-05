/** What the message box says: what to type, and, while the agent is working, when the message goes. */
export function composerWords(changing: null | string, busy: boolean): { hint: null | string; placeholder: string; } {
  return {
    placeholder: changing ? "Say what to change" : "Ask for a material, or a change",
    hint: busy ? "Will send when the agent is done" : null,
  };
}
