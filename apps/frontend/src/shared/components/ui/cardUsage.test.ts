import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { expect, it } from "vitest";

// Shadcn's Card pads only its height; CardHeader, CardContent and CardFooter pad the sides.
const SRC = resolve(__dirname, "../../..");
const CARD_IMPORT = "@/shared/components/ui/card";
const PART = /^<Card(Header|Content|Footer|Title|Description|Action)\b/;
const CARD_OPEN = /<Card(\s[^>]*)?>/g;
const STRIPPED_PART = /<Card(Header|Content|Footer)\b[^>]*className="[^"]*\b(p|px)-0\b/g;
const PADDED_CARD = /<Card(\s[^>]*?)?\sclassName="[^"]*\b(p|px|py)-\d/g;

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      return entry.name === "node_modules" ? [] : sources(path);
    }
    return entry.name.endsWith(".tsx") && !entry.name.includes(".test.") ? [path] : [];
  });
}

function misuses(path: string): string[] {
  const text = readFileSync(path, "utf8");
  if (!text.includes(CARD_IMPORT)) {
    return [];
  }
  const where = (index: number) => `${relative(SRC, path)}:${text.slice(0, index).split("\n").length}`;
  const outside = [...text.matchAll(CARD_OPEN)]
    .filter((match) => !match[0].endsWith("/>"))
    .filter((match) => !PART.test(text.slice(match.index + match[0].length).trimStart()))
    .map((match) => `${where(match.index)} content outside CardHeader/CardContent`);
  const stripped = [...text.matchAll(STRIPPED_PART)].map((match) => `${where(match.index)} side padding removed`);
  const padded = [...text.matchAll(PADDED_CARD)].map((match) => `${where(match.index)} padding set on Card`);
  return [...outside, ...stripped, ...padded];
}

it("keeps every card's content inside the parts that pad it", () => {
  expect(sources(SRC).flatMap(misuses)).toEqual([]);
});
