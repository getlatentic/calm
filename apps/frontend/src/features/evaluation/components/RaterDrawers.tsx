import type { ReactNode } from "react";

import { Button } from "@/shared/components/ui/button";

import { RaterDrawerContents } from "./RaterDrawerContents";

type DrawerContentsProps = Parameters<typeof RaterDrawerContents>[0];

/** The side drawer beside the icon rail on wide screens; it collapses to zero width when closed. */
export function DesktopDrawer({
  isOpen,
  contents,
  children,
}: {
  children: ReactNode;
  contents: Omit<DrawerContentsProps, "children" | "fillHeight" | "onLeave">;
  isOpen: boolean;
}) {
  const isInert = !isOpen;
  const size = isOpen ? "w-[320px] opacity-100" : "w-0 opacity-0";
  return (
    <div
      className={`overflow-hidden border-r border-border bg-card backdrop-blur transition-[width,opacity] duration-200 ${size}`}
      inert={isInert}
    >
      <div className="flex h-full w-[320px] flex-col overflow-y-auto px-5 py-5">
        <RaterDrawerContents {...contents} fillHeight>
          {children}
        </RaterDrawerContents>
      </div>
    </div>
  );
}

/** The drawer over the page on narrow screens, with a backdrop button that closes it. */
export function MobileDrawer({
  contents,
  onClose,
  children,
}: {
  children: ReactNode;
  contents: Omit<DrawerContentsProps, "children" | "fillHeight" | "onLeave">;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-30 bg-black/30 min-[1200px]:hidden">
      <Button
        aria-label="Close revision-note details"
        className="absolute inset-0 h-auto rounded-none hover:bg-transparent"
        variant="ghost"
        onClick={onClose}
      />
      <div className="relative h-full w-[320px] overflow-y-auto border-r border-border bg-white px-5 py-5">
        <RaterDrawerContents {...contents} onLeave={onClose}>
          {children}
        </RaterDrawerContents>
      </div>
    </div>
  );
}
