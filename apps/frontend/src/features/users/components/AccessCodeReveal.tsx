import { CheckIcon, CopyIcon } from "lucide-react";
import { useState } from "react";

import { Button } from "@/shared/components/ui/button";

/** A new access code, shown once: CALM keeps only its hash, so it cannot be shown again. */
export function AccessCodeReveal({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const CopyStateIcon = copied ? CheckIcon : CopyIcon;
  const copyLabel = copied ? "Copied" : "Copy";
  const copy = () => {
    const { clipboard } = navigator as Partial<Navigator>;
    void clipboard
      ?.writeText(code)
      .then(() => setCopied(true))
      .catch(() => undefined);
  };
  return (
    <section aria-label="New access code" className="space-y-2">
      <p className="text-sm text-muted-foreground">Copy it now. It will not be shown again.</p>
      <div className="flex items-center gap-2">
        <output className="flex-1 rounded-md border bg-muted px-3 py-2 font-mono text-sm break-all">{code}</output>
        <Button size="sm" type="button" variant="outline" onClick={copy}>
          <CopyStateIcon />
          {copyLabel}
        </Button>
      </div>
    </section>
  );
}
