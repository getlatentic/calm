import { roleLabel } from "@/features/users/services/roleLabel";
import { signInLabel } from "@/features/users/services/signIn";
import { useAuthMe } from "@/shared/hooks/useAuthMe";

import { SettingsSection } from "./components/SettingsSection";

/** ``/app/settings/account``: who is signed in and how they sign in. */
export function AccountPage() {
  const { data: me } = useAuthMe();
  if (!me) return null;
  const rows: [string, string][] = [
    ["Name", me.full_name ?? "—"],
    ["Email", me.email ?? "—"],
    ["Signs in with", signInLabel(me.auth_id)],
    ["Role", roleLabel(me.role)],
  ];
  return (
    <SettingsSection title="Account" description="Your name and email come from the account you sign in with.">
      <dl className="grid grid-cols-[max-content_1fr] gap-x-8 gap-y-4 text-sm">
        {rows.map(([term, value]) => (
          <div key={term} className="contents">
            <dt className="text-muted-foreground">{term}</dt>
            <dd className="text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
    </SettingsSection>
  );
}
