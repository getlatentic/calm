"use client";

import { twMerge } from "tailwind-merge";

/** One selectable option in a ChoicePills group. */
export type ChoiceOption<T extends string> = {
  value: T;
  label: string;
};

/**
 * A small segmented choice control (radio-equivalent) used for the student's
 * confidence / difficulty / pace self-assessment. Controlled: the caller owns the
 * value and receives changes via onChange (so it binds cleanly to react-hook-form).
 */
export function ChoicePills<T extends string>(props: {
  label: string;
  options: ChoiceOption<T>[];
  value: T;
  onChange: (value: T) => void;
  name: string;
}) {
  const { label, options, value, onChange, name } = props;
  return (
    <fieldset className="space-y-1.5">
      <legend className="text-sm font-medium text-(--ink)">{label}</legend>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
        {options.map((option) => {
          const active = option.value === value;
          return (
            <button
              key={`${name}-${option.value}`}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(option.value)}
              className={twMerge(
                "rounded-full border px-3.5 py-1.5 text-sm font-medium transition-all duration-200",
                active
                  ? "border-transparent bg-(--accent) text-white shadow-sm"
                  : "border-(--line) bg-white/50 text-(--muted) hover:text-(--ink)"
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
