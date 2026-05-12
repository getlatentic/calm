"use client";

type ScoreChipOption = {
  value: number | string;
  label: string;
  caption?: string;
};

type ScoreChipFieldProps = {
  label: string;
  description?: string;
  value: number | string | undefined;
  options: ScoreChipOption[];
  onChange: (nextValue: number | string) => void;
  columnsClassName?: string;
  headerClassName?: string;
};

/** Renders a low-friction visible rating scale instead of a dropdown. */
export function ScoreChipField({
  label,
  description,
  value,
  options,
  onChange,
  columnsClassName = "grid-cols-2 sm:grid-cols-3",
  headerClassName,
}: ScoreChipFieldProps) {
  return (
    <div className="space-y-3">
      <div className={["space-y-1", headerClassName].filter(Boolean).join(" ")}>
        <p className="text-sm font-semibold text-[color:var(--ink)]">{label}</p>
        {description ? (
          <p className="text-sm leading-6 text-[color:var(--muted)]">{description}</p>
        ) : null}
      </div>

      <div className={`grid auto-rows-fr gap-2 ${columnsClassName}`}>
        {options.map((option) => {
          const isSelected = String(option.value) === String(value);
          return (
            <button
              key={String(option.value)}
              className={[
                "h-full min-h-14 rounded-2xl border px-3 py-3 text-left transition",
                "focus:outline-hidden focus:ring-2 focus:ring-[color:var(--accent)] focus:ring-offset-2",
                isSelected
                  ? "border-[color:var(--accent)] bg-[color:var(--accent-soft)] text-[color:var(--accent-deep)] shadow-sm"
                  : "border-[color:var(--line)] bg-white text-[color:var(--ink)] hover:border-[color:var(--accent)]",
              ].join(" ")}
              onClick={() => onChange(option.value)}
              type="button"
            >
              <span className="block text-sm font-semibold">{option.label}</span>
              {option.caption ? (
                <span className="mt-1 block text-xs text-inherit/75">{option.caption}</span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
