/** Pick one of many options from a labelled dropdown that sits on a single line. */
export function Picker({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: string; label: string }[];
  value: string | undefined;
  onChange: (value: string) => void;
}) {
  return (
    <label className="inline-flex items-center gap-3 text-sm">
      <span className="text-(--muted)">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-9 min-w-56 border border-(--line-2) bg-(--surface) px-3 text-(--ink) outline-none focus:border-(--ink)"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
