import { currentContent } from "@/features/content/status";
import type { ContentSummary, ContentTypeInfo } from "@/features/content/types";
import type { TermClassSubject } from "@/features/curriculum/hooks/useSchemeOfWork";
import type { PlanVersionSummary } from "@/features/lesson-plan/hooks/useSessionPlans";
import type { StatusKind } from "@/shared/components/ui/StatusMark";

/** One line of a lesson's home: what it is, where it stands and the one thing to do next. */
export type HomeRow = {
  key: string;
  title: string;
  status: StatusKind;
  detail?: string;
  /** Opens the thing itself; shown as a chevron when the row has no button. */
  href?: string;
  /** The one thing to do now. */
  action?: { label: string; href: string; primary?: boolean };
  /** A material to make: the row carries the button that makes it. */
  create?: { type: string };
};

const PLAN_PATH = "/research/teacher/lesson-plan";
const CLASS_TEST = "class-test";

/** The plan's row, from the lesson's plan versions (newest first). */
export function planRow(plans: PlanVersionSummary[], sessionId: string): HomeRow {
  const latest = plans[0];
  if (!latest) {
    return {
      key: "plan",
      title: "Lesson plan",
      status: "notStarted",
      action: { label: "Create plan", href: `${PLAN_PATH}/new?session_id=${sessionId}`, primary: true },
    };
  }
  const planHref = `${PLAN_PATH}/${latest.plan_id}?session_id=${sessionId}`;
  if (latest.status !== "approved") {
    return {
      key: "plan",
      title: "Lesson plan",
      status: "needsYou",
      detail: "Waiting for your review",
      action: { label: "Review", href: planHref },
    };
  }
  return {
    key: "plan",
    title: "Lesson plan",
    status: "complete",
    detail: latest.approved_at ? `Approved ${latest.approved_at.slice(0, 10)}` : "Approved",
    href: planHref,
  };
}

/** The newest approved plan version: the one the class materials are made from. */
export const approvedVersionOf = (plans: PlanVersionSummary[]): PlanVersionSummary | undefined =>
  plans.find((plan) => plan.status === "approved");

function materialRow(info: ContentTypeInfo, item: ContentSummary | undefined, planApproved: boolean): HomeRow {
  const base = { key: info.type, title: info.label };
  if (!planApproved) return { ...base, status: "locked" };
  if (!item) return { ...base, status: "notStarted", create: { type: info.type } };

  const href = `/research/teacher/content/${item.id}`;
  if (item.review_status === "rejected") {
    return { ...base, status: "rejected", detail: "Rejected", href };
  }
  if (item.review_status !== "approved") {
    return {
      ...base,
      status: "needsYou",
      detail: "Waiting for your review",
      action: { label: "Review", href },
    };
  }
  return {
    ...base,
    status: "complete",
    detail: info.type === CLASS_TEST ? "Sent to students" : undefined,
    href,
  };
}

/** The engine variants of a type exist to compare harnesses; a lesson shows them only once made. */
const isVariant = (info: ContentTypeInfo): boolean => info.type.endsWith("-engine");

/** The class materials, from the server's types, locked until the plan is approved. */
export function materialRows(
  types: ContentTypeInfo[],
  content: ContentSummary[],
  planApproved: boolean,
): HomeRow[] {
  return types
    .filter((info) => info.made_from_a_plan_version)
    .filter((info) => (!info.retired && !isVariant(info)) || currentContent(content, info.type))
    .map((info) => materialRow(info, currentContent(content, info.type), planApproved));
}

/** What the teacher has waiting on this lesson, for the panel. */
export const waitingOn = (rows: HomeRow[]): HomeRow[] => rows.filter((row) => row.status === "needsYou");

/** The rows for the class's learners: evidence once the class test is sent, then their notes. */
export function learnerRows(
  content: ContentSummary[],
  planVersionId: string | null,
  notes: { made: number; awaiting: number },
): HomeRow[] {
  const testSent = currentContent(content, CLASS_TEST)?.review_status === "approved";
  const evidence: HomeRow =
    testSent && planVersionId
      ? {
          key: "evidence",
          title: "Class evidence",
          status: "inProgress",
          detail: "How the class answered",
          href: `/research/teacher/diagnostics/${planVersionId}`,
        }
      : { key: "evidence", title: "Class evidence", status: "locked", detail: "Opens after the class test is sent" };
  const personalised: HomeRow =
    notes.awaiting > 0
      ? {
          key: "notes",
          title: "Personalised notes",
          status: "needsYou",
          detail: `${notes.made} approved · ${notes.awaiting} to review`,
          action: { label: "Review", href: "/research/teacher/pack-reviews" },
        }
      : notes.made > 0
        ? {
            key: "notes",
            title: "Personalised notes",
            status: "complete",
            detail: `${notes.made} approved`,
            href: "/research/teacher/pack-reviews",
          }
        : { key: "notes", title: "Personalised notes", status: "locked", detail: "Opens after learners answer" };
  return [evidence, personalised];
}

/** The lesson's title and week, found in the class's scheme of work. */
export function lessonOf(
  scheme: TermClassSubject | undefined,
  lessonPeriodId: string,
): { title: string; week: number } | null {
  for (const week of scheme?.weeks ?? []) {
    const period = week.lesson_periods.find((candidate) => candidate.id === lessonPeriodId);
    if (period) return { title: period.subtopic_title ?? period.title ?? week.title, week: week.week_number };
  }
  return null;
}
