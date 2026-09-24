import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  approveMaterial,
  findMaterials,
  generateMaterial,
  getMaterial,
  listApprovals,
  listMaterialTypes,
  listRevisions,
  reviseMaterial,
} from "../api/materials";
import { MaterialTypeSlug } from "../types";

const keys = {
  types: ["materialTypes"] as const,
  lesson: (planVersionId: string | null) => ["materials", "lesson", planVersionId] as const,
  one: (materialId: string) => ["materials", "one", materialId] as const,
  revisions: (materialId: string) => ["materials", "revisions", materialId] as const,
  approvals: (materialId: string) => ["materials", "approvals", materialId] as const,
};

export function useMaterialTypes() {
  return useQuery({ queryKey: keys.types, queryFn: listMaterialTypes });
}

export function useLessonMaterials(planVersionId: string | null) {
  return useQuery({
    queryKey: keys.lesson(planVersionId),
    queryFn: () => findMaterials(planVersionId as string),
    enabled: Boolean(planVersionId),
  });
}

export function useMaterial(materialId: string) {
  return useQuery({
    queryKey: keys.one(materialId),
    queryFn: () => getMaterial(materialId),
    enabled: Boolean(materialId),
  });
}

export function useMaterialRevisions(materialId: string) {
  return useQuery({ queryKey: keys.revisions(materialId), queryFn: () => listRevisions(materialId) });
}

export function useMaterialApprovals(materialId: string) {
  return useQuery({ queryKey: keys.approvals(materialId), queryFn: () => listApprovals(materialId) });
}

export function useGenerateMaterial(planVersionId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (type: MaterialTypeSlug) => generateMaterial(planVersionId as string, type),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["materials"] }),
  });
}

export function useReviseMaterial(materialId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (feedback: string) => reviseMaterial(materialId, feedback),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["materials"] }),
  });
}

export function useApproveMaterial(materialId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (expectedVersion: number) => approveMaterial(materialId, expectedVersion),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["materials"] });
      void queryClient.invalidateQueries({ queryKey: ["assessmentStatus"] });
      void queryClient.invalidateQueries({ queryKey: ["experiments"] });
    },
  });
}
