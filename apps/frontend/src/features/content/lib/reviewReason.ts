const isStop = (char: string): boolean => char === "." || char.trim() === "";

/** What a teacher reads under a rejected version: the reason given, without its closing full stops. */
export function rejectionDetail(reason: null | string | undefined): string {
  if (!reason) {
    return "Ask the agent to revise it, then review it again.";
  }
  let end = reason.length;
  while (end > 0 && isStop(reason.charAt(end - 1))) {
    end -= 1;
  }
  return reason.slice(0, end);
}
