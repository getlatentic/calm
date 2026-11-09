import { usePreferences } from "./usePreferences";

function Switch({
  label,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  checked: boolean;
  disabled: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 border transition-colors disabled:opacity-60 ${
        checked
          ? "border-(--ink) bg-(--ink)"
          : "border-(--line-2) bg-(--sunken)"
      }`}
    >
      <span
        aria-hidden="true"
        className={`absolute top-0.5 size-4.5 bg-white shadow-sm transition-all ${
          checked ? "left-5.5" : "left-0.5 bg-(--ink-2)"
        }`}
      />
    </button>
  );
}

function Row({
  title,
  detail,
  children,
}: {
  title: string;
  detail: string;
  children: React.ReactNode;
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

/** What the signed-in teacher has switched: the optional materials, and the demonstration setting. */
export function SettingsPage() {
  const {
    preferences,
    isLoading,
    isError,
    switchMaterial,
    switchReplay,
    isSaving,
  } = usePreferences();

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
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-(--faint)">
              Plugins
            </h2>
            <p className="text-sm text-(--ink-2)">
              Each plugin adds a material to your lessons. The lesson plan,
              lesson note, revision note and class test are always on.
            </p>
            <ul className="border border-(--line) bg-(--surface)">
              {preferences.materials.map((material) => (
                <Row
                  key={material.type}
                  title={material.label}
                  detail={
                    material.enabled
                      ? "On. It is offered on your lessons."
                      : "Off. It is not offered on your lessons."
                  }
                >
                  <Switch
                    label={material.label}
                    checked={material.enabled}
                    disabled={isSaving}
                    onChange={(enabled) =>
                      switchMaterial({ type: material.type, enabled })
                    }
                  />
                </Row>
              ))}
            </ul>
          </section>

          <section aria-label="Demonstration" className="flex flex-col gap-2">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-(--faint)">
              Demonstration
            </h2>
            <ul className="border border-(--line) bg-(--surface)">
              <Row
                title="Play back recorded runs"
                detail="Making a material plays back an earlier run of the agent, steps and all, instead of writing it new. Nothing is generated."
              >
                <Switch
                  label="Play back recorded runs"
                  checked={preferences.replay_runs}
                  disabled={isSaving}
                  onChange={switchReplay}
                />
              </Row>
            </ul>
          </section>
        </>
      ) : null}
    </div>
  );
}
