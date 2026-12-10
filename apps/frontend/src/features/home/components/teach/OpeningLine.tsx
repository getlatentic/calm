import type { RefObject } from "react";

import { Loader2Icon } from "lucide-react";

import { Button } from "@/shared/components/ui/button";

import type { GuestClassView } from "../../hooks/useGuestTeacher";

import { openingStatus } from "../../lib/openingStatus";

/** A line saying what is happening, with a spinner. */
export function Waiting({ children }: { children: string }) {
  return (
    <p className="flex items-center gap-2 text-sm text-muted-foreground" data-testid="guest-teacher-status">
      <Loader2Icon aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
      {children}
    </p>
  );
}

function AskingForClick({ children }: { children: string }) {
  return (
    <p className="text-sm font-medium text-foreground" data-testid="guest-teacher-status">
      {children}
    </p>
  );
}

function Stopped({ problem, onRetry }: { onRetry: () => void; problem: string }) {
  return (
    <div className="flex flex-col items-center gap-3">
      <p className="text-sm text-destructive" data-testid="guest-teacher-error" role="alert">
        {problem}
      </p>
      <Button data-testid="guest-teacher-retry" size="sm" variant="outline" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

function StatusLine({ view }: { view: GuestClassView }) {
  if (view.stage.kind === "stuck") {
    return <Stopped problem={view.stage.problem} onRetry={view.retry} />;
  }
  const status = openingStatus(view.stage);
  if (status === null) {
    return null;
  }
  if (view.stage.kind === "click") {
    return <AskingForClick>{status}</AskingForClick>;
  }
  return <Waiting>{status}</Waiting>;
}

/**
 * Under the box: how the free class stands, in one line, and Cloudflare's box when it asks for a
 * click. ``check`` stays mounted so the widget is never torn down between states.
 */
export function OpeningLine({ view, check }: { check: RefObject<HTMLDivElement | null>; view: GuestClassView }) {
  return (
    <div aria-live="polite" className="flex min-h-5 flex-col items-center gap-3">
      <StatusLine view={view} />
      <div ref={check} data-testid="guest-teacher-check" />
    </div>
  );
}
