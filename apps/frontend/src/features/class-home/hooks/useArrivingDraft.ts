import { useEffect, useState } from "react";

import { usePathname, useRouter, useSearchParams } from "@/shared/router";

import { HOME_DRAFT } from "../lib/homeAsk";

/**
 * Words another step put in Home's box, read once; the address then drops them, so a reload
 * starts with an empty box.
 */
export function useArrivingDraft(): null | string {
  const router = useRouter();
  const pathname = usePathname();
  const inAddress = useSearchParams().get(HOME_DRAFT);
  const [draft] = useState(inAddress);
  useEffect(() => {
    if (inAddress !== null) {
      router.replace(pathname);
    }
  }, [inAddress, pathname, router]);
  return draft;
}
