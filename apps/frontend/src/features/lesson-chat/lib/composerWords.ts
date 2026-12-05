/** What the message box says: what to type, and, while the agent is working, when the message goes. */
export function composerWords(changing: string | null, busy: boolean): { placeholder: string; hint: string | null } {
  return {
    placeholder: changing ? "Say what to change" : "Ask for a material, or a change",
    hint: busy ? "Will send when the agent is done" : null,
  };
}
