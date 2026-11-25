import { ArrowUpIcon } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";

import { Button } from "@/shared/components/ui/button";

/** The chat's message box. Enter sends; the box clears once the message is taken. */
export function AskBox({ placeholder, busy, disabled = false, onSend, maxLength = 500 }: { placeholder: string; busy?: boolean; disabled?: boolean; onSend: (text: string) => void; maxLength?: number }) {
  "use no memo"; // react-hook-form 7 fills a registered input only when register() runs again on render.
  const { register, handleSubmit, reset, control } = useForm<{ text: string }>({ defaultValues: { text: "" } });
  const text = useWatch({ control, name: "text" });
  const send = handleSubmit(({ text: value }) => {
    const trimmed = value.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    reset({ text: "" });
  });
  return (
    <form onSubmit={send} className="grid gap-2 rounded-2xl border border-line-2 bg-surface px-3.5 py-3">
      <label className="sr-only" htmlFor="self-study-ask">
        {placeholder}
      </label>
      <textarea
        id="self-study-ask"
        rows={2}
        maxLength={maxLength}
        disabled={disabled}
        placeholder={placeholder}
        className="resize-none bg-transparent text-sm text-ink outline-none placeholder:text-faint disabled:cursor-not-allowed"
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            void send();
          }
        }}
        {...register("text")}
      />
      <div className="flex justify-end">
        <Button type="submit" size="icon-sm" variant="ghost" aria-label="Send" disabled={disabled || busy || !text?.trim()} className="rounded-full bg-sunken">
          <ArrowUpIcon />
        </Button>
      </div>
    </form>
  );
}
