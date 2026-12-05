import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { usePagedQuery } from "@/shared/api/usePagedQuery";

import {
  createInvestigation,
  endInvestigation,
  getInvestigation,
  getInvestigationResults,
  getPublishedStudy,
  listInvestigations,
} from "../lib/api";
import { InvestigationCreateRequest } from "../lib/experiments";

const investigationKey = (id: string) => ["investigation", id] as const;

/** Fetches the rolled-up rater results across an investigation's experiments. */
export const useInvestigationResults = (investigationId: null | string) =>
  useQuery({
    queryKey: ["investigationResults", investigationId ?? "empty"],
    queryFn: () => getInvestigationResults(investigationId ?? ""),
    enabled: Boolean(investigationId),
  });

/** The first 100 studies, running ones first: for choosing a study to add an experiment to. */
export const useInvestigations = () =>
  useQuery({
    queryKey: ["investigations", "first"],
    queryFn: async () => {
      const page = await listInvestigations(1, 100);
      return page.items;
    },
  });

/** The studies, a page at a time, for the Studies list. */
export const useInvestigationPage = () =>
  usePagedQuery({ queryKey: ["investigations", "page"], filters: [], fetchPage: (page) => listInvestigations(page) });

/** Whether the study from the published datasets is imported on this server. */
export const usePublishedStudy = () =>
  useQuery({ queryKey: ["publishedStudy"], queryFn: () => getPublishedStudy() });

/** Fetches one investigation with its member experiments. */
export const useInvestigation = (investigationId: null | string) =>
  useQuery({
    queryKey: investigationId ? investigationKey(investigationId) : ["investigation", "empty"],
    queryFn: () => getInvestigation(investigationId ?? ""),
    enabled: Boolean(investigationId),
  });

/** Creates an investigation and refreshes the list cache. */
export const useCreateInvestigation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: InvestigationCreateRequest) => createInvestigation(payload),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: ["investigations"] });
      void queryClient.setQueryData(investigationKey(data.investigation_id), data);
    },
  });
};

/** Ends an investigation and refreshes its detail cache. */
export const useEndInvestigation = (investigationId: null | string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => {
      if (!investigationId) {
        throw new Error("investigation_not_selected");
      }
      return endInvestigation(investigationId);
    },
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: ["investigations"] });
      if (investigationId) {
        void queryClient.setQueryData(investigationKey(investigationId), data);
      }
    },
  });
};
