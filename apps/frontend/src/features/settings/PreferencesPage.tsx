import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { Badge } from "@/shared/components/ui/badge";
import { ErrorMessage } from "@/shared/components/ui/ErrorMessage";
import { Switch } from "@/shared/components/ui/switch";

import type { Material } from "./api";

import { MaterialCard, MaterialList, MaterialName, MaterialNote, MaterialText } from "./components/SettingsParts";
import { SettingsSection } from "./components/SettingsSection";
import { usePreferences } from "./usePreferences";

/** A built-in material is always on; any other has its own switch. */
function MaterialControl({
  material,
  id,
  disabled,
  onSwitch,
}: {
  disabled: boolean;
  id: string;
  material: Material;
  onSwitch: (enabled: boolean) => void;
}) {
  if (material.core) {
    return <Badge variant="secondary">Built in</Badge>;
  }
  return (
    <Switch
      aria-label={material.label}
      checked={material.enabled}
      disabled={disabled}
      id={id}
      onCheckedChange={onSwitch}
    />
  );
}

/** One material, as shadcn's switch rows: what it is on the left, its switch on the right. */
function MaterialRow({
  material,
  disabled,
  onSwitch,
}: {
  disabled: boolean;
  material: Material;
  onSwitch: (enabled: boolean) => void;
}) {
  const id = `material-${material.type}`;
  return (
    <MaterialCard>
      <MaterialText>
        <MaterialName htmlFor={id}>{material.label}</MaterialName>
        <MaterialNote>{material.description}</MaterialNote>
      </MaterialText>
      <MaterialControl disabled={disabled} id={id} material={material} onSwitch={onSwitch} />
    </MaterialCard>
  );
}

/** ``/app/settings/preferences``: the materials your lessons offer, switched for you alone. */
export function PreferencesPage() {
  const { preferences, isLoading, isError, switchMaterial, isSaving } = usePreferences();
  return (
    <SettingsSection
      description="The materials your lessons offer. Built-in ones are always on; switching one off hides it from your lessons only."
      title="Materials"
    >
      {isLoading && <ContentSkeleton label="Loading" />}
      {isError && <ErrorMessage>Your preferences did not load. Refresh to try again.</ErrorMessage>}
      {preferences && (
        <MaterialList>
          {preferences.materials.map((material) => (
            <MaterialRow
              key={material.type}
              disabled={isSaving}
              material={material}
              onSwitch={(enabled) => switchMaterial({ type: material.type, enabled })}
            />
          ))}
        </MaterialList>
      )}
    </SettingsSection>
  );
}
