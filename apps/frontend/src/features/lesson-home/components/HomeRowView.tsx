import type { ReactNode } from "react";

import { useGenerateContent } from "@/features/content/hooks/useContent";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { Chevron } from "@/shared/components/ui/Chevron";
import { StatusMark } from "@/shared/components/ui/StatusMark";
import { Link } from "@/shared/router";
import { assertNever } from "@/shared/lib/assertNever";

import {
  homeRowDrawingOf,
  makingDetailOf,
  makingProgressOf,
  makingStatusOf,
} from "../lib/homeRowView";
import type { HomeRow } from "../lib/lessonHome";
import {
  AlternativeLink,
  HomeRowActions,
  HomeRowItem,
  HomeRowLink,
  HomeRowText,
} from "./HomeRowParts";

/** A material not made yet: its row carries the button that makes it, and follows the job. */
function CreateRow({ row, planVersionId }: { row: HomeRow; planVersionId: string }) {
  const type = row.create?.type ?? row.key;
  const generate = useGenerateContent(planVersionId, type);
  const progress = makingProgressOf(generate.isPending, generate.failure !== null || generate.isError);
  const isWriting = progress === "writing";
  const alternative = isWriting ? undefined : row.alternative;
  const createLabel = progress === "stopped" ? "Try again" : (row.create?.label ?? "Create");
  const create = () => generate.create({ sources: type === "revision-note" ? "lesson-note" : undefined });

  return (
    <HomeRowItem>
      <StatusMark kind={makingStatusOf(progress, row.status)} />
      <HomeRowText title={row.title} detail={makingDetailOf(progress)} />
      <HomeRowActions>
        {alternative && <AlternativeLink href={alternative.href}>{alternative.label}</AlternativeLink>}
        <Button variant="secondary" size="sm" disabled={isWriting} onClick={create}>
          {createLabel}
        </Button>
      </HomeRowActions>
    </HomeRowItem>
  );
}

function ActionRow({ row, action, body }: { row: HomeRow; action: NonNullable<HomeRow["action"]>; body: ReactNode }) {
  const linkClass = buttonVariants({ variant: action.primary ? "default" : "secondary", size: "sm" });
  return (
    <HomeRowItem>
      {body}
      <HomeRowActions>
        {row.alternative && <AlternativeLink href={row.alternative.href}>{row.alternative.label}</AlternativeLink>}
        <Link href={action.href} className={linkClass}>
          {action.label}
        </Link>
      </HomeRowActions>
    </HomeRowItem>
  );
}

/** One line of a lesson's home. A line shows a button or a chevron, never both. */
export function HomeRowView({ row, planVersionId }: { row: HomeRow; planVersionId: string | null }) {
  const drawing = homeRowDrawingOf(row, planVersionId);
  const isLocked = row.status === "locked";
  const body = (
    <>
      <StatusMark kind={row.status} />
      <HomeRowText title={row.title} detail={row.detail} muted={isLocked} />
    </>
  );
  switch (drawing.kind) {
    case "create":
      return <CreateRow row={drawing.row} planVersionId={drawing.planVersionId} />;
    case "action":
      return <ActionRow row={drawing.row} action={drawing.action} body={body} />;
    case "link":
      return (
        <HomeRowLink href={drawing.href}>
          {body}
          <Chevron size={16} />
        </HomeRowLink>
      );
    case "plain":
      return <HomeRowItem>{body}</HomeRowItem>;
    default:
      return assertNever(drawing);
  }
}
