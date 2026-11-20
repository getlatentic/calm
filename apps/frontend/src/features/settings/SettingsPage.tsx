import type { ReactNode } from "react";

import { WorkspacesSection } from "@/features/workspaces/WorkspacesSection";
import { Switch } from "@/shared/components/ui/switch";

import type { Material } from "./api";
import { usePreferences } from "./usePreferences";

const Heading = ({ children }: { children: ReactNode }) => (
  <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground/70">
    {children}
  </h2>
);

function Card({
  title,
  detail,
  children,
}: {
  title: string;
  detail: string;
  children: ReactNode;
}) {
  return (
    <li className="flex flex-col justify-between gap-4 border border-border bg-card p-4">
      <div className="flex flex-col gap-1">
        <span className="text-sm font-semibold text-foreground">{title}</span>
        <span className="text-xs text-muted-foreground">{detail}</span>
      </div>
      <div className="flex items-center justify-between gap-3">{children}</div>
    </li>
  );
}

const state = (material: Material): string => (material.enabled ? "On" : "Off");

/** The signed-in teacher's workspaces, and the materials they have switched. */
export function SettingsPage() {
  const { preferences, isLoading, isError, switchMaterial, isSaving } = usePreferences();

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-8 py-6">
      <h1 className="text-2xl font-semibold text-foreground">Settings</h1>

      <WorkspacesSection />

      {isLoading ? <p className="text-sm text-muted-foreground">Loading…</p> : null}
      {isError ? (
        <p className="text-sm text-destructive">
          The settings could not be loaded.
        </p>
      ) : null}

      {preferences ? (
        <>
          <section aria-label="Materials" className="flex flex-col gap-3">
            <Heading>Materials</Heading>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {preferences.materials.map((material) => (
                <Card
                  key={material.type}
                  title={material.label}
                  detail={material.description}
                >
                  {material.core ? (
                    <span className="text-xs text-muted-foreground">Built in</span>
                  ) : (
                    <>
                      <span className="text-xs text-muted-foreground">
                        {state(material)}
                      </span>
                      <Switch
                        aria-label={material.label}
                        checked={material.enabled}
                        disabled={isSaving}
                        onCheckedChange={(enabled) =>
                          switchMaterial({ type: material.type, enabled })
                        }
                      />
                    </>
                  )}
                </Card>
              ))}
            </ul>
          </section>

        </>
      ) : null}
    </div>
  );
}
