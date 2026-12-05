import { MoreHorizontalIcon, PrinterIcon } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import { useRouter } from "@/shared/router";

import { SIGN_IN_CARDS_PATH } from "../lib/paths";

/** The class's occasional actions, behind ⋯ beside the page's main one. */
export function ClassActions() {
  const router = useRouter();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button aria-label="More class actions" size="icon" variant="outline" />}>
        <MoreHorizontalIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-48">
        <DropdownMenuItem onClick={() => router.push(SIGN_IN_CARDS_PATH)}>
          <PrinterIcon />
          Print sign-in cards
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
