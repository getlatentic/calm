import { Button } from "@/shared/components/ui/button";
import { SubjectFilterOption } from "@/features/student/lib/studentLessons";

type SubjectFilterPillsProps = {
  options: SubjectFilterOption[];
  active: string;
  onSelect: (value: string) => void;
};

/** Subject tab rail (underline-active) — the primary organizer of the student workspace. */
export default function SubjectFilterPills({
  options,
  active,
  onSelect,
}: SubjectFilterPillsProps) {
  return (
    <nav className="flex flex-wrap gap-6 border-b border-border text-sm">
      {options.map((option) => {
        const isActive = active === option.value;
        return (
          <Button
            key={option.value}
            variant="ghost"
            onClick={() => onSelect(option.value)}
            className={`-mb-px h-auto rounded-none border-0 border-b-2 px-0 pt-0 pb-2 hover:bg-transparent ${
              isActive
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {option.label} <span className="text-muted-foreground/70">({option.count})</span>
          </Button>
        );
      })}
    </nav>
  );
}
