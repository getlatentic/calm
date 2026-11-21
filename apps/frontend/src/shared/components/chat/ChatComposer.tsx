import { ArrowUpIcon, SquareIcon } from "lucide-react";
import type { ReactNode, Ref } from "react";

import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@/shared/components/ui/input-group";

type Working = { onStop: () => void; isStopping: boolean } | null;

/**
 * The one message box of every chat with the agent. Its round button sends; while the agent works
 * it stops the agent instead, and once words are typed Send takes the round button and Stop steps
 * aside, smaller. `hint` says what sending will do, shown once something is typed.
 */
export function ChatComposer({
  value,
  onChange,
  onSend,
  placeholder,
  working = null,
  hint = null,
  label = "Message the agent",
  boxRef,
  testId,
  leading = null,
}: {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  placeholder: string;
  working?: Working;
  hint?: string | null;
  label?: string;
  boxRef?: Ref<HTMLTextAreaElement>;
  testId?: string;
  /** A control at the start of the box's foot, such as a way to attach something. */
  leading?: ReactNode;
}) {
  const typed = value.trim().length > 0;
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (typed) onSend();
      }}
    >
      <InputGroup className="rounded-2xl bg-card">
        <InputGroupTextarea
          ref={boxRef}
          aria-label={label}
          placeholder={placeholder}
          value={value}
          maxLength={4000}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              if (typed) onSend();
            }
          }}
          data-testid={testId}
        />
        <InputGroupAddon align="block-end">
          {leading}
          {typed && hint ? <span className="text-xs text-muted-foreground">{hint}</span> : null}
          <span className="ml-auto flex items-center gap-1.5">
            {working ? <StopButton {...working} quiet={typed} /> : null}
            {typed || !working ? (
              <InputGroupButton
                type="submit"
                variant={typed ? "default" : "secondary"}
                size="icon-sm"
                className="rounded-full"
                aria-label="Send"
                aria-disabled={!typed}
              >
                <ArrowUpIcon />
              </InputGroupButton>
            ) : null}
          </span>
        </InputGroupAddon>
      </InputGroup>
    </form>
  );
}

function StopButton({ onStop, isStopping, quiet }: { onStop: () => void; isStopping: boolean; quiet: boolean }) {
  return (
    <InputGroupButton
      type="button"
      variant={quiet ? "outline" : "default"}
      size={quiet ? "icon-xs" : "icon-sm"}
      className={quiet ? "rounded-full" : "rounded-full bg-foreground text-background hover:bg-foreground/85"}
      aria-label="Stop"
      disabled={isStopping}
      onClick={onStop}
      data-testid="chat-stop"
    >
      <SquareIcon aria-hidden="true" className="size-2.5 fill-current" />
    </InputGroupButton>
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
