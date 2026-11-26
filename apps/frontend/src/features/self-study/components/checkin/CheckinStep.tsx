import type { Overlay, Session, SupportOption } from "@calm/attention";

import { Button } from "@/shared/components/ui/button";

import { AnswerButton, CheckinFrame } from "./CheckinFrame";
import { HELPED_CHOICES, optionCopy, sectionName, THOUGHT_CHOICES } from "./copy";

interface Props {
  session: Session;
  overlay: Overlay;
  /** The check-in's heading, such as "Check-in 1". */
  label: string;
  /** The answers given so far in this check-in. */
  rows: readonly [string, string][];
  /** Where the learner was reading when it began, such as "section 3". */
  where: string | null;
  sectionIds: readonly string[];
}

/**
 * The check-in as it stands, in the chat: the offer, the thought question, whether they had
 * noticed, what would help, and later whether it helped. Each answer applies when tapped, and the
 * answers so far stay in view above the next question.
 */
export function CheckinStep({ session, overlay, label, rows, where, sectionIds }: Props) {
  switch (overlay.kind) {
    case "checkin":
      return <OfferStep session={session} label={label} where={where} />;
    case "probe":
      return <ThoughtStep session={session} label={label} rows={rows} meta={overlay.origin === "random" ? undefined : "1 of 3"} />;
    case "awareness":
      return <AwarenessStep session={session} label={label} rows={rows} />;
    case "support":
      return <SupportStep session={session} label={label} rows={rows} options={overlay.options} afterAwareness={overlay.cause === "awareness"} sectionIds={sectionIds} />;
    case "reflection":
      return <ReflectionStep session={session} label={label} />;
    case "noticing":
      return <NoticingStep session={session} label={label} body={overlay.body} />;
    case "break":
      return <BreakStep session={session} />;
    case "review":
      return null;
  }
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
    <CheckinFrame label={label} testId="checkin-offer" active>
      <div className="grid gap-1">
        <p className="text-[15px] font-semibold text-ink">Would you like a quick check-in?</p>
        <p className="text-sm text-ink-2">{awaySentence(session)} That doesn’t always mean you lost focus.</p>
      </div>
      {where !== null ? (
        <span className="inline-flex items-center gap-1.5 justify-self-start rounded-full bg-warning-tint px-2.5 py-0.5 text-xs font-medium text-warning-ink">
          <span className="size-1.5 rounded-full bg-warning" aria-hidden />
          Last place you read: {where}
        </span>
      ) : null}
      <div className="flex gap-2">
        <Button size="sm" onClick={() => session.respondToCheckin("check_in")} data-testid="check-in">
          Check in
        </Button>
        <Button size="sm" variant="outline" onClick={() => session.respondToCheckin("continue_learning")}>
          Not now
        </Button>
      </div>
    </CheckinFrame>
  );
}

function ThoughtStep({ session, label, rows, meta }: { session: Session; label: string; rows: readonly [string, string][]; meta: string | undefined }) {
  return (
    <CheckinFrame label={label} meta={meta} testId="thought-probe" active rows={rows}>
      <p className="text-[15px] font-semibold text-ink">Just before this, what were you thinking about?</p>
      <div className="grid gap-1.5">
        {THOUGHT_CHOICES.map((choice) => (
          <AnswerButton key={choice.value} title={choice.label} onClick={() => session.submitThought(choice.value)} />
        ))}
      </div>
      <button type="button" onClick={() => session.skipProbe()} className="justify-self-start text-xs text-ink-2 underline underline-offset-2 hover:text-ink">
        Skip this check-in
      </button>
    </CheckinFrame>
  );
}

function AwarenessStep({ session, label, rows }: { session: Session; label: string; rows: readonly [string, string][] }) {
  return (
    <CheckinFrame label={label} meta="2 of 3" testId="awareness-probe" active rows={rows}>
      <p className="text-[15px] font-semibold text-ink">Before I asked, had you noticed you were thinking about something else?</p>
      <div className="grid gap-1.5">
        <AnswerButton title="Yes, I’d noticed" onClick={() => session.submitAwareness(true)} />
        <AnswerButton title="No, not until you asked" onClick={() => session.submitAwareness(false)} />
      </div>
    </CheckinFrame>
  );
}

interface SupportProps {
  session: Session;
  label: string;
  rows: readonly [string, string][];
  options: readonly SupportOption[];
  afterAwareness: boolean;
  sectionIds: readonly string[];
}

function SupportStep({ session, label, rows, options, afterAwareness, sectionIds }: SupportProps) {
  return (
    <CheckinFrame label={label} meta={afterAwareness ? "3 of 3" : undefined} testId="support-options" active rows={rows}>
      <p className="text-[15px] font-semibold text-ink">{afterAwareness ? "That’s common. What would help you get back to studying?" : "What would help you get back to studying?"}</p>
      <div className="grid gap-1.5">
        {options.map((option) => {
          const copy = optionCopy(option, sectionName(sectionIds, option.sectionId));
          return <AnswerButton key={`${option.support}-${option.actionId ?? "none"}`} title={copy.title} detail={copy.detail} suggested={option.recommended} onClick={() => session.chooseSupport(option)} />;
        })}
      </div>
    </CheckinFrame>
  );
}

function ReflectionStep({ session, label }: { session: Session; label: string }) {
  return (
    <CheckinFrame label={label} meta="last question" testId="reflection" active>
      <p className="text-[15px] font-semibold text-ink">Did that help you get back to studying?</p>
      <div className="grid grid-cols-3 gap-1.5">
        {HELPED_CHOICES.map((choice) => (
          <AnswerButton key={choice.value} title={choice.label} onClick={() => session.submitReflection(choice.value, null)} />
        ))}
      </div>
    </CheckinFrame>
  );
}

function NoticingStep({ session, label, body }: { session: Session; label: string; body: string }) {
  return (
    <CheckinFrame label={label} testId="noticing" active>
      <p className="text-sm text-ink">{body}</p>
      <Button size="sm" className="justify-self-start" onClick={() => session.completeNoticing()}>
        I’m ready to carry on
      </Button>
    </CheckinFrame>
  );
}

function BreakStep({ session }: { session: Session }) {
  return (
    <CheckinFrame label="Break" testId="break-offer" active>
      <p className="text-sm text-ink">Time for a short break? You asked for one about this far into a lesson.</p>
      <div className="flex gap-2">
        <Button size="sm" onClick={() => session.respondToBreak("take_break")}>
          Take a short break
        </Button>
        <Button size="sm" variant="outline" onClick={() => session.respondToBreak("keep_going")}>
          Keep going
        </Button>
      </div>
    </CheckinFrame>
  );
}
