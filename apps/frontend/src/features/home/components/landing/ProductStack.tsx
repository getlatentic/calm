import { CircleCheckIcon } from "lucide-react";

import { ApprovedNotePreview } from "./ApprovedNotePreview";

const MATERIALS = ["Lesson plan", "Lesson note", "Class test"];

/** What CALM makes for one lesson: the class materials, approved, and one learner's note in front. */
export function ProductStack({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`relative w-full max-w-[440px] pb-48 ${className}`}>
      <div className="rounded-2xl border border-(--accent-line) bg-(--surface) p-6 shadow-(--shadow)">
        <p className="text-xs font-semibold text-(--ink-2)">Class materials · JSS1 Gold</p>
        <p className="mt-2 text-lg font-semibold text-(--ink)">Mixed fractions</p>
        <ul className="mt-4 divide-y divide-(--line) border-t border-(--line)">
          {MATERIALS.map((material) => (
            <li key={material} className="flex items-center justify-between py-3 text-[15px] text-(--ink)">
              {material}
              <CircleCheckIcon className="size-5 text-(--growth-ink)" />
            </li>
          ))}
        </ul>
      </div>
      <ApprovedNotePreview className="absolute bottom-0 left-6 right-0 sm:left-auto sm:-right-6 sm:w-[300px]" />
    </div>
  );
}
