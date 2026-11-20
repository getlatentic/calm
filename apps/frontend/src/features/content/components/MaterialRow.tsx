import { ReactNode } from "react";

import { Badge } from "@/shared/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/shared/components/ui/collapsible";

import { ContentStatus, audienceLine } from "../status";
import { ContentTypeInfo } from "@/features/content/types";

function Details({ info }: { info: ContentTypeInfo }) {
  const { spec } = info;
  return (
    <Collapsible className="text-xs text-muted-foreground">
      <CollapsibleTrigger className="cursor-pointer text-left text-primary">Details</CollapsibleTrigger>
      <CollapsibleContent className="mt-2 space-y-2">
        <p>{spec.material}</p>
        <p className="text-muted-foreground">For {audienceLine(spec.audience)}</p>
        <p className="font-semibold">Structure</p>
        <ul className="list-disc pl-5">
          {spec.structure.map((part) => (
            <li key={part}>{part}</li>
          ))}
        </ul>
        <p className="font-semibold">Requirements</p>
        <ul className="list-disc pl-5">
          {spec.requirements.map((requirement) => (
            <li key={requirement}>{requirement}</li>
          ))}
        </ul>
        {spec.adaptable.length > 0 ? (
          <p>
            <span className="font-semibold">Adapted to a learner in:</span>{" "}
            {spec.adaptable.join(", ")}
          </p>
        ) : (
          <p>Never adapted to a learner.</p>
        )}
        <p className="text-muted-foreground">Spec revision {spec.revision}</p>
      </CollapsibleContent>
    </Collapsible>
  );
}

/**
 * One material of a lesson: its name, where it stands and the one thing to do next, with what
 * it must do kept behind Details. Whatever else the row needs goes below as children.
 */
export function MaterialRow({
  info,
  status,
  action,
  children,
}: {
  info: ContentTypeInfo;
  status: ContentStatus;
  action?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <li className="space-y-2 border-t border-border pt-3 first:border-t-0 first:pt-0">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex items-center gap-3">
          <p className="text-sm font-semibold text-foreground">{info.label}</p>
          <Badge variant={status.variant}>{status.label}</Badge>
        </div>
        {action}
      </div>
      <Details info={info} />
      {children}
    </li>
  );
}
