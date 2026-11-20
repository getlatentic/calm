import { CircleCheckIcon } from "lucide-react";

import { ApprovedNotePreview } from "./ApprovedNotePreview";
import { Card, CardContent } from "@/shared/components/ui/card";

const MATERIALS = ["Lesson plan", "Lesson note", "Class test"];

/** What CALM makes for one lesson: the class materials, approved, and one learner's note in front. */
export function ProductStack({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`relative w-full max-w-[440px] pb-48 ${className}`}
    >
      <Card className="border-primary/25 [--card-spacing:--spacing(6)] shadow-(--shadow)"><CardContent>
        <p className="text-xs font-semibold text-muted-foreground">Class materials</p>
        <p className="mt-2 text-lg font-semibold text-foreground">
          Mixed fractions
        </p>
        <ul className="mt-4 divide-y divide-border border-t border-border">
          {MATERIALS.map((material) => (
            <li
              key={material}
              className="flex items-center justify-between py-3 text-[15px] text-foreground"
            >
              {material}
              <CircleCheckIcon className="size-5 text-success" />
            </li>
          ))}
        </ul>
      </CardContent></Card>
      <ApprovedNotePreview className="absolute bottom-0 left-6 right-0 sm:left-auto sm:-right-6 sm:w-[300px]" />
    </div>
  );
}
