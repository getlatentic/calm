// @vitest-environment jsdom
import { beforeEach, expect, it } from "vitest";

import { keepSidebarList, readSidebarList } from "./sidebarList";

beforeEach(() => window.localStorage.clear());

it("starts on chats", () => {
  expect(readSidebarList()).toBe("chats");
});

it("returns the listing last kept, and ignores a value it does not know", () => {
  keepSidebarList("lessons");
  expect(readSidebarList()).toBe("lessons");
  window.localStorage.setItem("calm.sidebar.list", "weeks");
  expect(readSidebarList()).toBe("chats");
});
