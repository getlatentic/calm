import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { termPlansWsUrl, triggerGenerateTermPlans } from "../lib/api";

/** One live progress event from the term-plan generation stream. */
export type TermPlanProgressEvent = {
  type: "start" | "progress" | "done" | "error";
  done?: number;
  total?: number;
  message?: string;
};

/**
 * Triggers batch lesson-plan generation for a workspace's term and subscribes to its
 * live progress WebSocket. On completion it refreshes the investigation so the lessons
 * flip to plan-ready. Replaces fire-and-refresh for this long-running job.
 */
export const useGenerateTermPlans = (
  workspaceId: string | null,
  investigationId?: string
) => {
  const [event, setEvent] = useState<TermPlanProgressEvent | null>(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!workspaceId) return;
    const socket = new WebSocket(termPlansWsUrl(workspaceId));
    socket.onmessage = (message) => {
      try {
        const payload = JSON.parse(message.data) as TermPlanProgressEvent;
        setEvent(payload);
        if (payload.type === "done" && investigationId) {
          void queryClient.invalidateQueries({ queryKey: ["investigation", investigationId] });
        }
      } catch {
        /* ignore malformed frames */
      }
    };
    return () => socket.close();
  }, [workspaceId, investigationId, queryClient]);

  const generate = useMutation({
    mutationFn: (approve: boolean) => triggerGenerateTermPlans(workspaceId ?? "", approve),
  });

  return { event, generate };
};
