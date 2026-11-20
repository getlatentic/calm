import { Badge } from "@/shared/components/ui/badge";

const VARIANT: Record<string, "success" | "destructive" | "default" | "secondary"> = {
  succeeded: "success",
  failed: "destructive",
  queued: "default",
  running: "default",
};

/** A job's or a run's state as a tag: green when it finished, red when it failed, blue while it waits or runs. */
export function StateBadge({ state }: { state: string }) {
  return <Badge variant={VARIANT[state] ?? "secondary"}>{state}</Badge>;
}
