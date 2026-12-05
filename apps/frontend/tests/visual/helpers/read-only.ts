import type { Locator } from "@playwright/test";

/** Control names that write, start work or leave the page. A click on one is refused. */
const WRITE_WORDS = [
  "delete",
  "remove",
  "approve",
  "generate",
  "save",
  "submit",
  "send",
  "create",
  "new",
  "make",
  "write",
  "reuse",
  "import",
  "upload",
  "assign",
  "rate",
  "accept",
  "reset",
  "withdraw",
  "end",
  "conclude",
  "archive",
  "add",
  "apply",
  "retry",
  "stop",
  "cancel",
  "join",
  "continue",
  "next",
  "finish",
  "done",
  "run",
  "start",
  "publish",
  "discard",
  "reject",
  "confirm",
  "regenerate",
  "download",
  "sign ?out",
  "log ?out",
  "ok\\b",
];
const WRITE_CONTROL = new RegExp(WRITE_WORDS.join("|"), "i");

const CLICK_TIMEOUT_MS = 3000;

async function controlName(target: Locator): Promise<string> {
  const label = await target.getAttribute("aria-label", { timeout: CLICK_TIMEOUT_MS });
  const text = label ?? (await target.innerText({ timeout: CLICK_TIMEOUT_MS }));
  return text.trim().split("\n")[0];
}

export async function clickReadOnly(target: Locator): Promise<void> {
  const name = await controlName(target);
  if (WRITE_CONTROL.test(name)) {
    throw new Error(`Refusing to click "${name}": it may write`);
  }
  await target.click({ timeout: CLICK_TIMEOUT_MS });
}
