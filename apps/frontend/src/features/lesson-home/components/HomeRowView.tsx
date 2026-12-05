import type { ReactNode } from "react";

import { useGenerateContent } from "@/features/content/hooks/useContent";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { Chevron } from "@/shared/components/ui/Chevron";
import { StatusMark } from "@/shared/components/ui/StatusMark";
import { assertNever } from "@/shared/lib/assertNever";
import { Link } from "@/shared/router";

import type { HomeRow } from "../lib/lessonHome";

import {
  homeRowDrawingOf,
  makingDetailOf,
  makingProgressOf,
  makingStatusOf,
} from "../lib/homeRowView";
import {
  AlternativeLink,
  HomeRowActions,
  HomeRowItem,
  HomeRowLink,
  HomeRowText,
} from "./HomeRowParts";

/** A material not made yet: its row carries the button that makes it, and follows the job. */
function CreateRow({ row, planVersionId }: { planVersionId: string; row: HomeRow; }) {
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
      <HomeRowText detail={makingDetailOf(progress)} title={row.title} />
      <HomeRowActions>
        {alternative && <AlternativeLink href={alternative.href}>{alternative.label}</AlternativeLink>}
        <Button disabled={isWriting} size="sm" variant="secondary" onClick={create}>
          {createLabel}
        </Button>
      </HomeRowActions>
    </HomeRowItem>
  );
}

function ActionRow({ row, action, body }: { action: NonNullable<HomeRow["action"]>; body: ReactNode; row: HomeRow; }) {
  const linkClass = buttonVariants({ variant: action.primary ? "default" : "secondary", size: "sm" });
  return (
    <HomeRowItem>
      {body}
      <HomeRowActions>
        {row.alternative && <AlternativeLink href={row.alternative.href}>{row.alternative.label}</AlternativeLink>}
        <Link className={linkClass} href={action.href}>
          {action.label}
        </Link>
      </HomeRowActions>
    </HomeRowItem>
  );
}

/** One line of a lesson's home. A line shows a button or a chevron, never both. */
export function HomeRowView({ row, planVersionId }: { planVersionId: null | string; row: HomeRow; }) {
  const drawing = homeRowDrawingOf(row, planVersionId);
  const isLocked = row.status === "locked";
  const body = (
    <>
      <StatusMark kind={row.status} />
      <HomeRowText detail={row.detail} muted={isLocked} title={row.title} />
    </>
  );
  switch (drawing.kind) {
    case "action":
      return <ActionRow action={drawing.action} body={body} row={drawing.row} />;
    case "create":
      return <CreateRow planVersionId={drawing.planVersionId} row={drawing.row} />;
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
