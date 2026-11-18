const FIGURES = [
  { value: "6", label: "lessons taught" },
  { value: "9", label: "learners" },
  { value: "4", label: "expert raters" },
  { value: "1,212", label: "scores" },
];

export function StudyFigures() {
  return (
    <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
      {FIGURES.map((figure) => (
        <div key={figure.label} className="rounded-lg border border-(--line) bg-(--surface) p-5">
          <dt className="text-sm text-(--ink-2)">{figure.label}</dt>
          <dd className="mt-1 text-[34px] font-light tracking-[-0.01em] text-(--ink)">{figure.value}</dd>
        </div>
      ))}
    </dl>
  );
}
