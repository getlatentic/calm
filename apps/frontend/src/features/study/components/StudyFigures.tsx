import { Card, CardContent } from "@/shared/components/ui/card";
const FIGURES = [
  { value: "6", label: "lessons taught" },
  { value: "9", label: "learners" },
  { value: "4", label: "expert raters" },
  { value: "1,212", label: "expert ratings" },
];

export function StudyFigures() {
  return (
    <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
      {FIGURES.map((figure) => (
        <Card
     key={figure.label}
     className="[--card-spacing:--spacing(5)] shadow-(--shadow)"
   ><CardContent className="flex flex-col-reverse">
          <dt className="mt-1 text-sm text-muted-foreground">{figure.label}</dt>
          <dd className="font-serif text-[40px] font-semibold leading-none tracking-[-0.015em] text-foreground">
            {figure.value}
          </dd>
        </CardContent></Card>
      ))}
    </dl>
  );
}
