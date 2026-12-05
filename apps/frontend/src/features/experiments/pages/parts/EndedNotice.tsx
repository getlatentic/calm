import { MutedText } from "./Text";

/** Said on the tabs that act on a running experiment, once the experiment has ended. */
export function EndedNotice() {
  return <MutedText className="py-6">Nothing runs on an ended experiment.</MutedText>;
}
