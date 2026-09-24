import { apiFetch } from "@/shared/api/client";

import {
  Approval,
  Level,
  Material,
  MaterialSummary,
  MaterialTypeInfo,
  MaterialTypeSlug,
  Revision,
} from "../types";

const MATERIALS = "/materials";
const id = (materialId: string) => `${MATERIALS}/${encodeURIComponent(materialId)}`;

/** Every material type with its current spec. */
export const listMaterialTypes = (): Promise<MaterialTypeInfo[]> =>
  apiFetch<MaterialTypeInfo[]>(`${MATERIALS}/types`);

/** Materials generated from one plan version, newest first. */
export const findMaterials = (planVersionId: string): Promise<MaterialSummary[]> =>
  apiFetch<MaterialSummary[]>(`${MATERIALS}?plan_version_id=${encodeURIComponent(planVersionId)}`);

export const getMaterial = (materialId: string): Promise<Material> =>
  apiFetch<Material>(id(materialId));

/** Generate a material of one type from a frozen plan version; it stays pending until approved. */
export const generateMaterial = (
  planVersionId: string,
  type: MaterialTypeSlug,
  level: Level = "class"
): Promise<Material> =>
  apiFetch<Material>(MATERIALS, {
    method: "POST",
    body: JSON.stringify({ plan_version_id: planVersionId, type, level }),
  });

/** Revise the material with the teacher's feedback; it goes back to pending review. */
export const reviseMaterial = (materialId: string, feedback: string): Promise<Revision> =>
  apiFetch<Revision>(`${id(materialId)}/revisions`, {
    method: "POST",
    body: JSON.stringify({ feedback }),
  });

export const listRevisions = (materialId: string): Promise<Revision[]> =>
  apiFetch<Revision[]>(`${id(materialId)}/revisions`);

/** Approve the version the teacher reviewed; a class test is then sent to its students. */
export const approveMaterial = (materialId: string, expectedVersion: number): Promise<Material> =>
  apiFetch<Material>(`${id(materialId)}/approvals`, {
    method: "POST",
    body: JSON.stringify({ expected_version: expectedVersion }),
  });

export const listApprovals = (materialId: string): Promise<Approval[]> =>
  apiFetch<Approval[]>(`${id(materialId)}/approvals`);
