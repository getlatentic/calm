import { ArrowUpIcon, SquareIcon } from "lucide-react";
import type { ComponentProps, FormEvent, KeyboardEvent, ReactNode, Ref } from "react";

import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@/shared/components/ui/input-group";

import { composerView, stopLook } from "./composerView";

type Working = { onStop: () => void; isStopping: boolean } | null;

type ComposerText = {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  placeholder: string;
  label?: string;
};

type ComposerExtras = {
  working?: Working;
  hint?: string | null;
  boxRef?: Ref<HTMLTextAreaElement>;
  testId?: string;
  /** A control at the start of the box's foot, such as a way to attach something. */
  leading?: ReactNode;
};

type ChatComposerProps = ComposerText & ComposerExtras;

type ComposerFootProps = {
  view: ReturnType<typeof composerView>;
  hint: string | null;
  working: Working;
  leading: ReactNode;
};

function SendButton({ view }: { view: ReturnType<typeof composerView> }) {
  const send = {
    type: "submit",
    variant: view.sendVariant,
    size: "icon-sm",
    className: "rounded-full",
    "aria-label": "Send",
    "aria-disabled": view.sendDisabled,
  } satisfies ComponentProps<typeof InputGroupButton>;
  return (
    <InputGroupButton {...send}>
      <ArrowUpIcon />
    </InputGroupButton>
  );
}

function StopButton({ onStop, isStopping, quiet }: { onStop: () => void; isStopping: boolean; quiet: boolean }) {
  const look = stopLook(quiet);
  const stop = {
    type: "button",
    variant: look.variant,
    size: look.size,
    className: look.className,
    "aria-label": "Stop",
    disabled: isStopping,
    onClick: onStop,
  } satisfies ComponentProps<typeof InputGroupButton>;
  return (
    <InputGroupButton {...stop} data-testid="chat-stop">
      <SquareIcon aria-hidden="true" className="size-2.5 fill-current" />
    </InputGroupButton>
  );
}

function ComposerFoot({ view, hint, working, leading }: ComposerFootProps) {
  return (
    <>
      {leading}
      {view.showHint && <span className="text-xs text-muted-foreground">{hint}</span>}
      <span className="ml-auto flex items-center gap-1.5">
        {working && <StopButton {...working} quiet={view.typed} />}
        {view.showSend && <SendButton view={view} />}
      </span>
    </>
  );
}

/**
 * The one message box of every chat with the agent. Its round button sends; while the agent works
 * it stops the agent instead, and once words are typed Send takes the round button and Stop steps
 * aside, smaller. `hint` says what sending will do, shown once something is typed.
 */
export function ChatComposer({ value, onChange, onSend, placeholder, label = "Message the agent", ...extras }: ChatComposerProps) {
  const { working = null, hint = null, boxRef, testId, leading = null } = extras;
  const view = composerView({ value, hint, working: working !== null });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (view.typed) onSend();
  };
  const sendOnEnter = (event: KeyboardEvent) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (view.typed) onSend();
    }
  };
  const textarea = {
    ref: boxRef,
    "aria-label": label,
    placeholder,
    value,
    maxLength: 4000,
    onChange: (event) => onChange(event.target.value),
    onKeyDown: sendOnEnter,
  } satisfies ComponentProps<typeof InputGroupTextarea>;
  return (
    <form onSubmit={submit}>
      <InputGroup className="rounded-2xl bg-card">
        <InputGroupTextarea {...textarea} data-testid={testId} />
        <InputGroupAddon align="block-end">
          <ComposerFoot view={view} hint={hint} working={working} leading={leading} />
        </InputGroupAddon>
      </InputGroup>
    </form>
  );
}

/** The message box at rest, before there is anything to talk about: it says when there will be. */
export function RestingComposer({ hint }: { hint: string }) {
  return (
    <InputGroup className="rounded-2xl bg-card">
      <InputGroupTextarea aria-label="Message the agent" placeholder={hint} readOnly tabIndex={-1} />
      <InputGroupAddon align="block-end">
        <InputGroupButton
          variant="secondary"
          size="icon-sm"
          className="ml-auto cursor-default rounded-full text-muted-foreground"
          aria-label="Send"
          aria-disabled="true"
        >
          <ArrowUpIcon />
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  );
}
