import { useState } from "react";

import { keepSidebarList, readSidebarList, type SidebarList } from "../lib/sidebarList";

/** Which listing the class sidebar shows, kept in the browser. */
export function useSidebarList(): [SidebarList, (list: SidebarList) => void] {
  const [list, setList] = useState(readSidebarList);
  const choose = (next: SidebarList) => {
    setList(next);
    keepSidebarList(next);
  };
  return [list, choose];
}
