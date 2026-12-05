import type { ReactNode } from "react";

import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/shared/components/ui/collapsible";
import { Link } from "@/shared/router";

const COPY = {
  network: {
    title: "We can't reach the service",
    body: "The system is temporarily unavailable. Try again in a moment.",
  },
  http: {
    title: "Something went wrong",
    body: "We couldn't check your sign-in just now. Try again, or sign in again.",
  },
} as const;

function PageCenter({ children }: { children: ReactNode }) {
  return <div className="flex justify-center py-16">{children}</div>;
}

function ActionRow({ children }: { children: ReactNode }) {
  return <div className="flex items-center gap-4">{children}</div>;
}

function TechnicalDetails({ children }: { children: ReactNode }) {
  return (
    <Collapsible className="text-[11px] text-muted-foreground">
      <CollapsibleTrigger className="cursor-pointer text-left">Technical details</CollapsibleTrigger>
      <CollapsibleContent className="mt-1 font-mono break-words text-muted-foreground" render={<p />}>
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}

/** Shown in place of the page when the sign-in check could not be made: says why, and offers a retry. */
export function ServiceUnavailable({
  reason,
  detail,
  retrying,
  onRetry,
}: {
  detail: string;
  onRetry: () => void;
  reason: keyof typeof COPY;
  retrying: boolean;
}) {
  const retryLabel = retrying ? "Trying…" : "Try again";
  return (
    <PageCenter>
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>{COPY[reason].title}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p className="text-muted-foreground">{COPY[reason].body}</p>
          <ActionRow>
            <Button
              className="h-auto p-0 font-semibold text-primary underline hover:no-underline"
              disabled={retrying}
              variant="link"
              onClick={onRetry}
            >
              {retryLabel}
            </Button>
            <Link className="text-muted-foreground underline" href="/sign-in">
              Sign in
            </Link>
          </ActionRow>
          <TechnicalDetails>{detail}</TechnicalDetails>
        </CardContent>
      </Card>
    </PageCenter>
  );
}
