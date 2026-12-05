import { useEffect } from "react";
import { isRouteErrorResponse, useLocation, useRouteError } from "react-router";

import { Button } from "@/shared/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/shared/components/ui/collapsible";

import { ErrorActions, ErrorDetails, ErrorPageLayout, NoticeLink, NoticeTitle } from "./NoticePages";
import { reloadIfStale } from "./staleBundle";

const CONTENT_PAGE = /^\/app\/content\/[^/]+/;

function lessonPagePath(pathname: string): string {
  return CONTENT_PAGE.exec(pathname)?.[0] ?? "/app";
}

function technicalMessage(error: unknown): string {
  if (isRouteErrorResponse(error)) {
    return `${error.status} ${error.statusText}`;
  }
  return error instanceof Error ? error.message : String(error);
}

/** Root `errorElement`: a plain-language page for any unhandled render or loader error. */
export function RouteErrorPage() {
  const error = useRouteError();
  const { pathname } = useLocation();

  useEffect(() => {
    void reloadIfStale(error);
  }, [error]);

  return (
    <ErrorPageLayout>
      <NoticeTitle>Something went wrong on this page</NoticeTitle>
      <p className="mb-6">Reload to get the latest version.</p>
      <ErrorActions>
        <Button onClick={() => window.location.reload()}>Reload</Button>
        <NoticeLink href={lessonPagePath(pathname)}>Back to the lesson page</NoticeLink>
      </ErrorActions>
      <Collapsible>
        <CollapsibleTrigger className="cursor-pointer text-xs font-semibold text-muted-foreground">
          Details
        </CollapsibleTrigger>
        <CollapsibleContent>
          <ErrorDetails>{technicalMessage(error)}</ErrorDetails>
        </CollapsibleContent>
      </Collapsible>
    </ErrorPageLayout>
  );
}
