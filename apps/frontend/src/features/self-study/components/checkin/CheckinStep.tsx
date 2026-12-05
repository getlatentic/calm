import type { Overlay, Session, SupportOption } from "@calm/attention";

import { Button } from "@/shared/components/ui/button";
import { assertNever } from "@/shared/lib/assertNever";

import { Tag } from "@/features/self-study/components/Tag";

import { AnswerButton, CheckinFrame } from "./CheckinFrame";
import { AnswerList, BodyText, ButtonRow, OfferText, Question, SkipButton } from "./CheckinParts";
import { followsAwareness, HELPED_CHOICES, probeMeta, supportChoices, supportMeta, supportQuestion, THOUGHT_CHOICES } from "./copy";

export type CheckinContext = {
  /** The check-in's heading, such as "Check-in 1". */
  label: string;
  /** The answers given so far in this check-in. */
  rows: readonly [string, string][];
  /** Where the learner was reading when it began, such as "section 3". */
  where: string | null;
  sectionIds: readonly string[];
}

type Props = {
  session: Session;
  overlay: Overlay;
  context: CheckinContext;
}

/** How long gaze was away in the window that brought the check-in, in whole seconds. */
function awaySentence(session: Session): string {
  const shown = [...session.recorder.events].reverse().find((e) => e.kind === "checkin_triggered");
  if (shown?.kind !== "checkin_triggered") return "You’ve looked away from the lesson for a while.";
  const { outsideProportion, windowMs } = shown.payload.features;
  const window = Math.round(windowMs / 1000);
  return `You’ve looked away from the lesson for ${Math.round(outsideProportion * window)} of the last ${window} seconds.`;
}

function OfferStep({ session, label, where }: { session: Session; label: string; where: string | null }) {
  return (
    <CheckinFrame header={{ label }} testId="checkin-offer" active>
      <OfferText title="Would you like a quick check-in?">{awaySentence(session)} That doesn’t always mean you lost focus.</OfferText>
      {where && <Tag tone="warning">Last place you read: {where}</Tag>}
      <ButtonRow>
        <Button size="sm" onClick={() => session.respondToCheckin("check_in")} data-testid="check-in">
          Check in
        </Button>
        <Button size="sm" variant="outline" onClick={() => session.respondToCheckin("continue_learning")}>
          Not now
        </Button>
      </ButtonRow>
    </CheckinFrame>
  );
}

function ThoughtStep({ session, label, rows, meta }: { session: Session; label: string; rows: readonly [string, string][]; meta: string | undefined }) {
  return (
    <CheckinFrame header={{ label, meta }} testId="thought-probe" active rows={rows}>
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

function AwarenessStep({ session, label, rows }: { session: Session; label: string; rows: readonly [string, string][] }) {
  return (
    <CheckinFrame header={{ label, meta: "2 of 3" }} testId="awareness-probe" active rows={rows}>
      <Question>Before I asked, had you noticed you were thinking about something else?</Question>
      <AnswerList>
        <AnswerButton title="Yes, I’d noticed" onClick={() => session.submitAwareness(true)} />
        <AnswerButton title="No, not until you asked" onClick={() => session.submitAwareness(false)} />
      </AnswerList>
    </CheckinFrame>
  );
}

type SupportProps = {
  session: Session;
  context: CheckinContext;
  options: readonly SupportOption[];
  afterAwareness: boolean;
}

function SupportStep({ session, context, options, afterAwareness }: SupportProps) {
  const { label, rows, sectionIds } = context;
  const choices = supportChoices(options, sectionIds);
  return (
    <CheckinFrame header={{ label, meta: supportMeta(afterAwareness) }} testId="support-options" active rows={rows}>
      <Question>{supportQuestion(afterAwareness)}</Question>
      <AnswerList>
        {choices.map((choice) => (
          <AnswerButton key={choice.key} title={choice.title} detail={choice.detail} suggested={choice.suggested} onClick={() => session.chooseSupport(choice.option)} />
        ))}
      </AnswerList>
    </CheckinFrame>
  );
}

function ReflectionStep({ session, label }: { session: Session; label: string }) {
  return (
    <CheckinFrame header={{ label, meta: "last question" }} testId="reflection" active>
      <Question>Did that help you get back to studying?</Question>
      <AnswerList columns={3}>
        {HELPED_CHOICES.map((choice) => (
          <AnswerButton key={choice.value} title={choice.label} onClick={() => session.submitReflection(choice.value, null)} />
        ))}
      </AnswerList>
    </CheckinFrame>
  );
}

function NoticingStep({ session, label, body }: { session: Session; label: string; body: string }) {
  return (
    <CheckinFrame header={{ label }} testId="noticing" active>
      <BodyText>{body}</BodyText>
      <Button size="sm" className="justify-self-start" onClick={() => session.completeNoticing()}>
        I’m ready to carry on
      </Button>
    </CheckinFrame>
  );
}

function BreakStep({ session }: { session: Session }) {
  return (
    <CheckinFrame header={{ label: "Break" }} testId="break-offer" active>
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
    case "checkin":
      return <OfferStep session={session} label={label} where={where} />;
    case "probe":
      return <ThoughtStep session={session} label={label} rows={rows} meta={probeMeta(overlay.origin)} />;
    case "awareness":
      return <AwarenessStep session={session} label={label} rows={rows} />;
    case "support":
      return <SupportStep session={session} context={context} options={overlay.options} afterAwareness={followsAwareness(overlay.cause)} />;
    case "reflection":
      return <ReflectionStep session={session} label={label} />;
    case "noticing":
      return <NoticingStep session={session} label={label} body={overlay.body} />;
    case "break":
      return <BreakStep session={session} />;
    case "review":
      return null;
    default:
      return assertNever(overlay);
  }
}
