import type { Overlay, Session, SupportOption } from "@calm/attention";

import { Tag } from "@/features/self-study/components/Tag";
import { Button } from "@/shared/components/ui/button";
import { assertNever } from "@/shared/lib/assertNever";

import { AnswerButton, CheckinFrame } from "./CheckinFrame";
import { AnswerList, BodyText, ButtonRow, OfferText, Question, SkipButton } from "./CheckinParts";
import {
  followsAwareness,
  HELPED_CHOICES,
  probeMeta,
  supportChoices,
  supportMeta,
  supportQuestion,
  THOUGHT_CHOICES,
} from "./copy";

type CheckinContext = {
  /** The check-in's heading, such as "Check-in 1". */
  label: string;
  /** The answers given so far in this check-in. */
  rows: readonly [string, string][];
  sectionIds: readonly string[];
  /** Where the learner was reading when it began, such as "section 3". */
  where: null | string;
};

type Props = {
  context: CheckinContext;
  overlay: Overlay;
  session: Session;
};

/** How long gaze was away in the window that brought the check-in, in whole seconds. */
function awaySentence(session: Session): string {
  const shown = [...session.recorder.events].reverse().find((e) => e.kind === "checkin_triggered");
  if (shown?.kind !== "checkin_triggered") {
    return "You’ve looked away from the lesson for a while.";
  }
  const { outsideProportion, windowMs } = shown.payload.features;
  const window = Math.round(windowMs / 1000);
  return `You’ve looked away from the lesson for ${Math.round(outsideProportion * window)} of the last ${window} seconds.`;
}

function OfferStep({ session, label, where }: { label: string; session: Session; where: null | string }) {
  return (
    <CheckinFrame active header={{ label }} testId="checkin-offer">
      <OfferText title="Would you like a quick check-in?">
        {awaySentence(session)} That doesn’t always mean you lost focus.
      </OfferText>
      {where && <Tag tone="warning">Last place you read: {where}</Tag>}
      <ButtonRow>
        <Button data-testid="check-in" size="sm" onClick={() => session.respondToCheckin("check_in")}>
          Check in
        </Button>
        <Button size="sm" variant="outline" onClick={() => session.respondToCheckin("continue_learning")}>
          Not now
        </Button>
      </ButtonRow>
    </CheckinFrame>
  );
}

function ThoughtStep({
  session,
  label,
  rows,
  meta,
}: {
  label: string;
  meta: string | undefined;
  rows: readonly [string, string][];
  session: Session;
}) {
  return (
    <CheckinFrame active header={{ label, meta }} rows={rows} testId="thought-probe">
      <Question>Just before this, what were you thinking about?</Question>
      <AnswerList>
        {THOUGHT_CHOICES.map((choice) => (
          <AnswerButton key={choice.value} title={choice.label} onClick={() => session.submitThought(choice.value)} />
        ))}
      </AnswerList>
      <SkipButton onClick={() => session.skipProbe()}>Skip this check-in</SkipButton>
    </CheckinFrame>
  );
}

function AwarenessStep({
  session,
  label,
  rows,
}: {
  label: string;
  rows: readonly [string, string][];
  session: Session;
}) {
  return (
    <CheckinFrame active header={{ label, meta: "2 of 3" }} rows={rows} testId="awareness-probe">
      <Question>Before I asked, had you noticed you were thinking about something else?</Question>
      <AnswerList>
        <AnswerButton title="Yes, I’d noticed" onClick={() => session.submitAwareness(true)} />
        <AnswerButton title="No, not until you asked" onClick={() => session.submitAwareness(false)} />
      </AnswerList>
    </CheckinFrame>
  );
}

type SupportProps = {
  afterAwareness: boolean;
  context: CheckinContext;
  options: readonly SupportOption[];
  session: Session;
};

function SupportStep({ session, context, options, afterAwareness }: SupportProps) {
  const { label, rows, sectionIds } = context;
  const choices = supportChoices(options, sectionIds);
  return (
    <CheckinFrame active header={{ label, meta: supportMeta(afterAwareness) }} rows={rows} testId="support-options">
      <Question>{supportQuestion(afterAwareness)}</Question>
      <AnswerList>
        {choices.map((choice) => (
          <AnswerButton
            key={choice.key}
            detail={choice.detail}
            suggested={choice.suggested}
            title={choice.title}
            onClick={() => session.chooseSupport(choice.option)}
          />
        ))}
      </AnswerList>
    </CheckinFrame>
  );
}

function ReflectionStep({ session, label }: { label: string; session: Session }) {
  return (
    <CheckinFrame active header={{ label, meta: "last question" }} testId="reflection">
      <Question>Did that help you get back to studying?</Question>
      <AnswerList columns={3}>
        {HELPED_CHOICES.map((choice) => (
          <AnswerButton
            key={choice.value}
            title={choice.label}
            onClick={() => session.submitReflection(choice.value, null)}
          />
        ))}
      </AnswerList>
    </CheckinFrame>
  );
}

function NoticingStep({ session, label, body }: { body: string; label: string; session: Session }) {
  return (
    <CheckinFrame active header={{ label }} testId="noticing">
      <BodyText>{body}</BodyText>
      <Button className="justify-self-start" size="sm" onClick={() => session.completeNoticing()}>
        I’m ready to carry on
      </Button>
    </CheckinFrame>
  );
}

function BreakStep({ session }: { session: Session }) {
  return (
    <CheckinFrame active header={{ label: "Break" }} testId="break-offer">
      <BodyText>Time for a short break? You asked for one about this far into a lesson.</BodyText>
      <ButtonRow>
        <Button size="sm" onClick={() => session.respondToBreak("take_break")}>
          Take a short break
        </Button>
        <Button size="sm" variant="outline" onClick={() => session.respondToBreak("keep_going")}>
          Keep going
        </Button>
      </ButtonRow>
    </CheckinFrame>
  );
}

/**
 * The check-in as it stands, in the chat: the offer, the thought question, whether they had
 * noticed, what would help, and later whether it helped. Each answer applies when tapped, and the
 * answers so far stay in view above the next question.
 */
export function CheckinStep({ session, overlay, context }: Props) {
  const { label, rows, where } = context;
  switch (overlay.kind) {
    case "awareness":
      return <AwarenessStep label={label} rows={rows} session={session} />;
    case "break":
      return <BreakStep session={session} />;
    case "checkin":
      return <OfferStep label={label} session={session} where={where} />;
    case "noticing":
      return <NoticingStep body={overlay.body} label={label} session={session} />;
    case "probe":
      return <ThoughtStep label={label} meta={probeMeta(overlay.origin)} rows={rows} session={session} />;
    case "reflection":
      return <ReflectionStep label={label} session={session} />;
    case "review":
      return null;
    case "support":
      return (
        <SupportStep
          afterAwareness={followsAwareness(overlay.cause)}
          context={context}
          options={overlay.options}
          session={session}
        />
      );
    default:
      return assertNever(overlay);
  }
}
