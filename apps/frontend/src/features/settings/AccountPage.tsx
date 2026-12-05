import { roleLabel } from "@/features/users/services/roleLabel";
import { signInLabel } from "@/features/users/services/signIn";
import { useAuthMe } from "@/shared/hooks/useAuthMe";

import { FactList } from "./components/SettingsParts";
import { SettingsSection } from "./components/SettingsSection";

/** ``/app/settings/account``: who is signed in and how they sign in. */
export function AccountPage() {
  const { data: me } = useAuthMe();
  if (!me) {
    return null;
  }
  const rows: [string, string][] = [
    ["Name", me.full_name ?? "—"],
    ["Email", me.email ?? "—"],
    ["Signs in with", signInLabel(me)],
    ["Role", roleLabel(me.role)],
  ];
  return (
    <SettingsSection description="Your name and email come from the account you sign in with." title="Account">
      <FactList facts={rows} />
    </SettingsSection>
  );
}
