import { useState } from "react";

import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";

const labelClass =
  "text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground";

/** Edit a list of free-text strings: per-row edit + remove, plus an add field. */
export function StringListField({
  label,
  items,
  onChange,
  className = "space-y-2",
}: {
  label: string;
  items: string[];
  onChange: (items: string[]) => void;
  className?: string;
}) {
  const [draftNew, setDraftNew] = useState("");
  const add = () => {
    if (!draftNew.trim()) return;
    onChange([...items, draftNew.trim()]);
    setDraftNew("");
  };
  return (
    <section className={className}>
      <p className={labelClass}>{label}</p>
      {items.map((item, index) => (
        <div key={index} className="flex items-center gap-2">
          <Input
            value={item}
            onChange={(event) =>
              onChange(
                items.map((value, i) =>
                  i === index ? event.target.value : value,
                ),
              )
            }
          />
          <Button
            variant="link"
            size="sm"
            onClick={() => onChange(items.filter((_, i) => i !== index))}
            className="px-0 text-muted-foreground hover:text-destructive hover:no-underline"
          >
            remove
          </Button>
        </div>
      ))}
      <div className="flex items-center gap-2">
        <Input
          value={draftNew}
          placeholder={`Add ${label.toLowerCase()}…`}
          onChange={(event) => setDraftNew(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              add();
            }
          }}
        />
        <Button
          variant="link"
          size="sm"
          onClick={add}
          className="px-0 font-semibold text-primary"
        >
          add
        </Button>
      </div>
    </section>
  );
}
