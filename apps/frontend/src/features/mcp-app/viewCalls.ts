/** What a view may ask the host to do with the server, and what the host fixes in each request. */

/** The tools a view may call: comment on the content it shows, read the conversation, reload it. */
export const VIEW_TOOLS = ["comment_on_content", "conversation_state", "show_content"] as const;

/** What a comment names besides the content: where it points, and what it says. */
const COMMENT_ARGUMENTS = ["comment", "unit_id", "path", "selected_text"] as const;

type Call = { name: string; arguments?: Record<string, unknown> };

const isViewTool = (name: string): name is (typeof VIEW_TOOLS)[number] =>
  (VIEW_TOOLS as readonly string[]).includes(name);

/**
 * The call the host makes for a view's request: refused unless the tool is one of the three, with
 * the content the view is shown fixed, so a view cannot reach other content, and with only the
 * arguments a comment takes, as text.
 */
export function callForView(
  request: Call,
  input: Record<string, unknown>
): { name: string; arguments: Record<string, unknown> } {
  if (!isViewTool(request.name)) throw new Error(`A view may not call ${request.name}.`);
  const given = request.arguments ?? {};
  const kept: Record<string, string> = {};
  if (request.name === "comment_on_content") {
    for (const name of COMMENT_ARGUMENTS) {
      const value = given[name];
      if (typeof value === "string") kept[name] = value;
    }
  }
  return { name: request.name, arguments: { ...kept, content_id: input.content_id } };
}

/** The version a conversation's state names, when the result of the call is one. */
export function versionOf(result: { structuredContent?: unknown }): number | null {
  const state = result.structuredContent;
  if (typeof state !== "object" || state === null) return null;
  const version = (state as { version?: unknown }).version;
  return typeof version === "number" ? version : null;
}
