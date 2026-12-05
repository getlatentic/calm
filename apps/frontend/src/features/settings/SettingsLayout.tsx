import { Outlet } from "react-router";

import { useMyWorkspaces } from "@/features/workspaces/useWorkspaces";
import { PageHeader } from "@/shared/components/layouts/PageHeader";
import { Separator } from "@/shared/components/ui/separator";
import { usePathname } from "@/shared/router";

import {
  NavGroup,
  NavLink,
  PageColumn,
  SettingsBody,
  SettingsNav,
  SettingsPageLayout,
} from "./components/SettingsParts";
import { settingsGroups } from "./settingsNav";
import { navGroupsView } from "./settingsNavView";

/** ``/app/settings``: shadcn's settings layout, the pages listed beside the one open. */
export function SettingsLayout() {
  const pathname = usePathname();
  const { data: workspaces } = useMyWorkspaces();
  const groups = navGroupsView(settingsGroups(workspaces ?? []), pathname);

  return (
    <SettingsPageLayout>
      <PageHeader lede="Your account, how CALM works for you, and the workspaces you belong to." title="Settings" />
      <Separator />
      <SettingsBody>
        <SettingsNav>
          {groups.map((group) => (
            <NavGroup key={group.key} heading={group.heading}>
              {group.links.map((link) => (
                <NavLink key={link.href} href={link.href} open={link.open}>
                  {link.label}
                </NavLink>
              ))}
            </NavGroup>
          ))}
        </SettingsNav>
        <PageColumn>
          <Outlet />
        </PageColumn>
      </SettingsBody>
    </SettingsPageLayout>
  );
}
