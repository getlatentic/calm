import { Badge } from "@/shared/components/ui/badge";
import { Switch } from "@/shared/components/ui/switch";

import type { Material } from "./api";
import { SettingsSection } from "./components/SettingsSection";
import { usePreferences } from "./usePreferences";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

/** ``/app/settings/preferences``: the materials your lessons offer, switched for you alone. */
export function PreferencesPage() {
  const { preferences, isLoading, isError, switchMaterial, isSaving } = usePreferences();
  return (
    <SettingsSection
      title="Materials"
      description="The materials your lessons offer. Built-in ones are always on; switching one off hides it from your lessons only."
    >
      {isLoading ? <ContentSkeleton label="Loading" /> : null}
      {isError ? <p className="text-sm text-destructive">Your preferences did not load. Refresh to try again.</p> : null}
      {preferences ? (
        <ul className="flex flex-col gap-3">
          {preferences.materials.map((material) => (
            <MaterialRow
              key={material.type}
              material={material}
              disabled={isSaving}
              onSwitch={(enabled) => switchMaterial({ type: material.type, enabled })}
            />
          ))}
        </ul>
      ) : null}
    </SettingsSection>
  );
}

/** One material, as shadcn's switch rows: what it is on the left, its switch on the right. */
function MaterialRow({ material, disabled, onSwitch }: { material: Material; disabled: boolean; onSwitch: (enabled: boolean) => void }) {
  const id = `material-${material.type}`;
  return (
    <li className="flex items-center justify-between gap-4 rounded-lg border p-4">
      <div className="flex flex-col gap-0.5">
        <label htmlFor={id} className="text-sm font-medium text-foreground">
          {material.label}
        </label>
        <p className="text-sm text-muted-foreground">{material.description}</p>
      </div>
      {material.core ? (
        <Badge variant="secondary">Built in</Badge>
      ) : (
        <Switch id={id} aria-label={material.label} checked={material.enabled} disabled={disabled} onCheckedChange={onSwitch} />
      )}
    </li>
  );
}
