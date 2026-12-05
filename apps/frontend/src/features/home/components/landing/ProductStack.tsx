import type { ReactNode } from "react";

import { CircleCheckIcon } from "lucide-react";

import { Card, CardContent } from "@/shared/components/ui/card";

import { ApprovedNotePreview } from "./ApprovedNotePreview";

const MATERIALS = ["Lesson plan", "Lesson note", "Class test"];

function StackLayout({ className, children }: { children: ReactNode; className: string; }) {
  return (
    <div aria-hidden="true" className={`relative w-full max-w-[440px] pb-48 ${className}`}>
      {children}
    </div>
  );
}

function MaterialsCard({ children }: { children: ReactNode }) {
  return (
    <Card className="border-primary/25 [--card-spacing:--spacing(6)] shadow-(--shadow)">
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function CardLabel({ children }: { children: ReactNode }) {
  return <p className="text-xs font-semibold text-muted-foreground">{children}</p>;
}

function CardTitle({ children }: { children: ReactNode }) {
  return <p className="mt-2 text-lg font-semibold text-foreground">{children}</p>;
}

function MaterialList({ children }: { children: ReactNode }) {
  return <ul className="mt-4 divide-y divide-border border-t border-border">{children}</ul>;
}

function MaterialRow({ children }: { children: ReactNode }) {
  return (
    <li className="flex items-center justify-between py-3 text-[15px] text-foreground">
      {children}
      <CircleCheckIcon className="size-5 text-success" />
    </li>
  );
}

/** What CALM makes for one lesson: the class materials, approved, and one learner's note in front. */
export function ProductStack({ className = "" }: { className?: string }) {
  return (
    <StackLayout className={className}>
      <MaterialsCard>
        <CardLabel>Class materials</CardLabel>
        <CardTitle>Mixed fractions</CardTitle>
        <MaterialList>
          {MATERIALS.map((material) => (
            <MaterialRow key={material}>{material}</MaterialRow>
          ))}
        </MaterialList>
      </MaterialsCard>
      <ApprovedNotePreview className="absolute bottom-0 left-6 right-0 sm:left-auto sm:-right-6 sm:w-[300px]" />
    </StackLayout>
  );
}
