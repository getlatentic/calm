import { type ReactNode, useState } from "react";

import { useMySessions } from "@/features/self-study/hooks/useSelfStudy";
import { TRY_HOME } from "@/features/self-study/paths";
import { sidebarLinks } from "@/features/self-study/services/sidebarLinks";

import {
  HomeCrumb,
  MainColumn,
  Page,
  ResearchPreviewBadge,
  ShellLayout,
  Sidebar,
  SidebarFootnote,
  SidebarHeading,
  SidebarLink,
  SidebarLogo,
  SidebarToggle,
  TitleCrumb,
  TopBar,
} from "./ShellParts";

type Props = {
  activeId?: string;
  children: ReactNode;
  /** Studying needs the width, so a session page starts with the sidebar closed. */
  sidebarOpen?: boolean;
  title?: string;
};

/**
 * The self-study frame: a sidebar with the guest's own sessions, a bar leading home, and the page.
 * There is no account: what a guest made stays with this browser.
 */
export function SelfStudyShell({ title, activeId, sidebarOpen = true, children }: Props) {
  const { data: sessions = [] } = useMySessions();
  const [open, setOpen] = useState(sidebarOpen);
  const toggleSidebar = () => setOpen(!open);
  const links = sidebarLinks(sessions, activeId);
  const hasTitle = Boolean(title);
  const hasSessions = links.sessions.length > 0;
  return (
    <ShellLayout>
      <Sidebar open={open}>
        <SidebarLogo />
        <SidebarHeading>Self-study</SidebarHeading>
        <SidebarLink current={links.homeCurrent} href={TRY_HOME}>
          New topic
        </SidebarLink>
        {hasSessions && <SidebarHeading spaced>Your self-study</SidebarHeading>}
        {links.sessions.map((link) => (
          <SidebarLink key={link.id} truncated current={link.current} href={link.href}>
            {link.title}
          </SidebarLink>
        ))}
        <SidebarFootnote>Guest · kept in this browser</SidebarFootnote>
      </Sidebar>
      <MainColumn>
        <TopBar>
          <SidebarToggle open={open} onToggle={toggleSidebar} />
          <HomeCrumb hasTitle={hasTitle} />
          {hasTitle && <TitleCrumb>{title}</TitleCrumb>}
          <ResearchPreviewBadge />
        </TopBar>
        <Page>{children}</Page>
      </MainColumn>
    </ShellLayout>
  );
}
