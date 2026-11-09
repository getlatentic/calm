import type { ReactNode } from "react";

import { Button } from "@/shared/components/ui/Button";

import { usePreferences } from "./usePreferences";

function Row({
  title,
  detail,
  children,
}: {
  title: string;
  detail: string;
  children: ReactNode;
}) {
  return (
    <li className="flex items-center gap-4 border-t border-(--line) px-4 py-3 first:border-t-0">
      <div className="flex flex-1 flex-col gap-0.5">
        <span className="text-sm font-semibold text-(--ink)">{title}</span>
        <span className="text-xs text-(--ink-2)">{detail}</span>
      </div>
      {children}
    </li>
  );
}

const Heading = ({ children }: { children: ReactNode }) => (
  <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-(--faint)">
    {children}
  </h2>
);

/** What the signed-in teacher has switched, and the plugins they can add. */
export function SettingsPage() {
  const {
    preferences,
    library,
    isLoading,
    isError,
    switchMaterial,
    switchReplay,
    addPlugin,
    adding,
    addFailed,
    isSaving,
  } = usePreferences();
  const toAdd = library.filter((plugin) => !plugin.installed);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-8 py-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-(--ink)">Settings</h1>
        <p className="text-xs text-(--ink-2)">These apply to you alone.</p>
      </header>

      {isLoading ? <p className="text-sm text-(--ink-2)">Loading…</p> : null}
      {isError ? (
        <p className="text-sm text-(--danger)">
          The settings could not be loaded.
        </p>
      ) : null}

      {preferences ? (
        <>
          <section aria-label="Plugins" className="flex flex-col gap-2">
            <Heading>Plugins</Heading>
            <p className="text-sm text-(--ink-2)">
              Each plugin adds a material to your lessons. The lesson plan,
              lesson note, revision note and class test are always there.
            </p>
            <ul className="border border-(--line) bg-(--surface)">
              {preferences.materials.map((material) => (
                <Row
                  key={material.type}
                  title={material.label}
                  detail={
                    material.enabled
                      ? "On: offered on your lessons"
                      : "Off: not offered on your lessons"
                  }
                >
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={isSaving}
                    aria-label={`${material.enabled ? "Turn off" : "Turn on"} ${material.label}`}
                    onClick={() =>
                      switchMaterial({
                        type: material.type,
                        enabled: !material.enabled,
                      })
                    }
                  >
                    {material.enabled ? "Turn off" : "Turn on"}
                  </Button>
                </Row>
              ))}
            </ul>
          </section>

          <section
            aria-label="Available to add"
            className="flex flex-col gap-2"
          >
            <Heading>Available to add</Heading>
            {toAdd.length === 0 ? (
              <p className="text-sm text-(--ink-2)">
                Every plugin on hand is added.
              </p>
            ) : (
              <ul className="border border-(--line) bg-(--surface)">
                {toAdd.map((plugin) => (
                  <Row
                    key={plugin.folder}
                    title={plugin.adds.join(", ") || plugin.folder}
                    detail={plugin.description || `Version ${plugin.version}`}
                  >
                    <Button
                      size="sm"
                      isLoading={adding === plugin.folder}
                      disabled={adding !== null}
                      aria-label={`Add ${plugin.adds.join(", ") || plugin.folder}`}
                      onClick={() => addPlugin(plugin.folder)}
                    >
                      Add
                    </Button>
                  </Row>
                ))}
              </ul>
            )}
            {addFailed ? (
              <p className="text-sm text-(--danger)">
                The plugin could not be added.
              </p>
            ) : null}
          </section>

          <section aria-label="Demonstration" className="flex flex-col gap-2">
            <Heading>Demonstration</Heading>
            <ul className="border border-(--line) bg-(--surface)">
              <Row
                title="Play back recorded runs"
                detail={
                  preferences.replay_runs
                    ? "On: making a material plays back an earlier run of the agent, steps and all. Nothing is generated."
                    : "Off: making a material has the agent write it new."
                }
              >
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={isSaving}
                  aria-label={`${preferences.replay_runs ? "Turn off" : "Turn on"} playing back recorded runs`}
                  onClick={() => switchReplay(!preferences.replay_runs)}
                >
                  {preferences.replay_runs ? "Turn off" : "Turn on"}
                </Button>
              </Row>
            </ul>
          </section>
        </>
      ) : null}
    </div>
  );
}
