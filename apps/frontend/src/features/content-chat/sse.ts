/** One server-sent event: its sequence number when the server kept it, its kind and its data. */
export type ServerEvent = {
  data: Record<string, unknown>;
  kind: string;
  seq: null | number;
};

type Field = { name: string; value: string };

/** A frame line as its field and value; a blank line or a keep-alive comment has none. */
function fieldOf(line: string): Field | null {
  if (line === "" || line.startsWith(":")) {
    return null;
  }
  const at = line.indexOf(":");
  if (at < 0) {
    return { name: line, value: "" };
  }
  return { name: line.slice(0, at), value: line.slice(at + 1).replace(/^ /, "") };
}

const isDigits = (value: string): boolean => /^\d+$/.test(value);

/** The value of the last field called `name` that `accepts` the value. */
const lastValue = (
  fields: Field[],
  name: string,
  accepts: (value: string) => boolean = () => true,
): string | undefined => fields.findLast((field) => field.name === name && accepts(field.value))?.value;

function parseObject(text: string): null | Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(text);
    const isObject = typeof parsed === "object" && parsed !== null && !Array.isArray(parsed);
    return isObject ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function parseFrame(frame: string): null | ServerEvent {
  const fields = frame.split("\n").flatMap((line) => {
    const field = fieldOf(line);
    return field ? [field] : [];
  });
  const data = fields.filter((field) => field.name === "data").map((field) => field.value);
  if (data.length === 0) {
    return null;
  }
  const parsed = parseObject(data.join("\n"));
  if (!parsed) {
    return null;
  }
  const id = lastValue(fields, "id", isDigits);
  return { seq: id === undefined ? null : Number(id), kind: lastValue(fields, "event") ?? "message", data: parsed };
}

/**
 * Reads server-sent frames out of text that arrives in pieces. A frame ends at a blank line and
 * has `id`, `event` and `data` lines; a line that starts with `:` is a keep-alive and is dropped.
 */
export class SseParser {
  private pending = "";

  /** The events whose frames are complete in what has arrived so far. */
  push(chunk: string): ServerEvent[] {
    this.pending += chunk.replace(/\r\n/g, "\n");
    const frames = this.pending.split("\n\n");
    this.pending = frames.pop() ?? "";
    return frames.flatMap((frame) => {
      const event = parseFrame(frame);
      return event ? [event] : [];
    });
  }
}
