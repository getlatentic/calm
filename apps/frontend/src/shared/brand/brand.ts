/** The product's name, written once so every screen says the same thing. */
export const BRAND = {
  name: "CALM",
  expansion: "Curriculum-Aligned Learning Material",
  // CALM is a graspy product. The graspy wordmark is always lowercase.
  maker: "graspy",
} as const;

/** The study's open data: the four datasets, together and one by one. */
export const OPEN_DATA_URL = "https://huggingface.co/collections/tosinamuda/calm-datasets";
export const DATASET_URL = (name: string) => `https://huggingface.co/datasets/tosinamuda/${name}`;
