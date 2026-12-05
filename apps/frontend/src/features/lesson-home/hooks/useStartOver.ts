import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";

import { previewStartOver, startOver } from "../api/startOver";

/** Whether the start-over panel is open, what clearing the lesson would remove, and clearing it. */
export function useStartOver(lessonPeriodId: string) {
  const { currentWorkspace } = useTeachingWorkspace();
  const workspaceId = currentWorkspace?.id ?? "";
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const preview = useQuery({
    queryKey: ["start-over", workspaceId, lessonPeriodId],
    queryFn: () => previewStartOver(workspaceId, lessonPeriodId),
    enabled: open && Boolean(workspaceId),
    gcTime: 0,
  });
  const clear = useMutation({
    mutationFn: () => startOver(workspaceId, lessonPeriodId),
    onSuccess: () => {
      setOpen(false);
      void queryClient.invalidateQueries();
    },
  });
  return { open, setOpen, preview, clear };
}
