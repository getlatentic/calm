"use client";

import Link from "next/link";

import { Card } from "@/shared/components/ui/Card";
import { RoleIcon } from "@/features/home/components/RoleIcon";
import { RoleTileConfig } from "@/features/home/lib/roles";

/** A single selectable role entry on the landing page. */
export function RoleTile({ tile }: { tile: RoleTileConfig }) {
  return (
    <Link href={tile.href} className="group block transition-all duration-300 hover:scale-[1.01]">
      <Card className="flex h-full flex-col gap-4 border-2 border-transparent bg-white/60 p-7 text-left transition-all hover:border-(--line) hover:bg-white">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-(--accent-soft) text-(--accent-deep) transition-colors group-hover:bg-(--accent) group-hover:text-white">
          <RoleIcon icon={tile.icon} />
        </div>
        <div className="space-y-1.5">
          <h3 className="text-lg font-semibold text-(--ink)">{tile.title}</h3>
          <p className="text-sm leading-relaxed text-(--muted)">{tile.description}</p>
        </div>
      </Card>
    </Link>
  );
}
