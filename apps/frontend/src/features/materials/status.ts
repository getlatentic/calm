import { MaterialSummary, MaterialTypeSlug } from "./types";

export type MaterialStatus = {
  label: string;
  variant: "default" | "accent" | "success" | "warning";
};

export const NOT_CREATED: MaterialStatus = { label: "Not created", variant: "default" };

/** The class-level material of a type for this lesson: the newest one, if any. */
export function currentMaterial(
  materials: MaterialSummary[],
  type: MaterialTypeSlug
): MaterialSummary | undefined {
  return materials.find((material) => material.type === type && material.level === "class");
}

/**
 * Where one type stands for a lesson. Approving a class test is sending it to students,
 * so its approved state reads as sent.
 */
export function materialStatus(material: MaterialSummary | undefined): MaterialStatus {
  if (!material) return NOT_CREATED;
  if (material.review_status !== "approved") {
    return { label: "Awaiting your review", variant: "warning" };
  }
  return material.type === "class-test"
    ? { label: "Sent to students", variant: "success" }
    : { label: "Approved", variant: "success" };
}
