import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { expect, it } from "vitest";

import { cn, THEME_COLORS } from "./utils";

const theme = readFileSync(resolve(__dirname, "../../styles/globals.css"), "utf8").split("@theme inline {")[1].split("\n}")[0];

it("knows every colour the theme names", () => {
  expect(THEME_COLORS).toEqual([...theme.matchAll(/--color-([\w-]+):/g)].map((match) => match[1]));
});

it("lets a later theme colour replace an earlier one", () => {
  expect(cn("border border-transparent", "border-line-2")).toBe("border border-line-2");
  expect(cn("bg-surface", "bg-sunken")).toBe("bg-sunken");
});

it("gives an outline button its border even where its classes are used on a link", async () => {
  const { buttonVariants } = await import("@/shared/components/ui/button");
  const classes = buttonVariants({ variant: "outline" }).split(" ");

  expect(classes).toContain("border-line-2");
  expect(classes).not.toContain("border-transparent");
});
