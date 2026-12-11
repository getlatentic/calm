/** A material type a teacher can ask for, as the class offers it. */
export type NamedMaterial = { label: string; type: string };

/** The words that name each material type. A plan is asked for by "plan", so it has none here. */
export const MATERIAL_WORDS: readonly { type: string; words: readonly string[] }[] = [
  { words: ["questions"], type: "exam-questions" },
  { words: ["examples", "worked"], type: "worked-examples" },
  { words: ["test", "tests", "quiz", "assessment", "exam"], type: "class-test" },
  { words: ["slide", "slides", "deck", "presentation", "powerpoint"], type: "slide-deck" },
  { words: ["note", "notes"], type: "lesson-note" },
];

const wordsOf = (text: string): Set<string> => new Set(text.toLowerCase().match(/[a-z0-9]+/g) ?? []);

/** The first of the class's material types the text names, in the order above; null when it names none. */
export function materialNamed(text: string, materials: readonly NamedMaterial[]): NamedMaterial | null {
  const said = wordsOf(text);
  const named = MATERIAL_WORDS.filter((entry) => entry.words.some((word) => said.has(word)))
    .map((entry) => materials.find((m) => m.type === entry.type))
    .find((material) => material !== undefined);
  return named ? { type: named.type, label: named.label } : null;
}
