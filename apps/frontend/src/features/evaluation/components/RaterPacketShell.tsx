import type { ReactNode } from "react";

import { useDrawerState } from "../hooks/useDrawerState";
import { DesktopDrawer, MobileDrawer } from "./RaterDrawers";
import type { PacketLane } from "./packetLane";
import { RaterIconRail } from "./RaterIconRail";
import { RaterMobileBar } from "./RaterMobileBar";

type RaterPacketShellProps = {
  lane: PacketLane;
  drawerContent: ReactNode;
  children: ReactNode;
};

/** Wraps packet-detail pages in a compact app shell with a collapsible drawer. */
export function RaterPacketShell({ lane, drawerContent, children }: RaterPacketShellProps) {
  const drawer = useDrawerState();

  return (
    <div className="min-h-screen bg-background min-[1200px]:h-screen min-[1200px]:overflow-hidden">
      <div className="min-h-screen min-[1200px]:flex min-[1200px]:h-full min-[1200px]:overflow-hidden">
        <aside className="hidden min-[1200px]:flex min-[1200px]:h-full">
          <RaterIconRail lane={lane} drawer={drawer} />
          <DesktopDrawer isOpen={drawer.isOpen} contents={lane}>
            {drawerContent}
          </DesktopDrawer>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col min-[1200px]:h-screen min-[1200px]:overflow-hidden">
          <RaterMobileBar
            hypothesis={lane.hypothesis}
            backHref={lane.backHref}
            isDrawerOpen={drawer.isOpen}
            onOpenDrawer={drawer.open}
          />
          {drawer.isOpen && (
            <MobileDrawer contents={lane} onClose={drawer.close}>
              {drawerContent}
            </MobileDrawer>
          )}

          <main className="min-h-0 flex-1">{children}</main>
        </div>
      </div>
    </div>
  );
}
