import { useMutation, useQueryClient } from "@tanstack/react-query";

import { addLearner } from "../api/signIns";

/** Adds a learner to a class with their sign-in; the class's list and its sign-in cards are read again. */
export function useAddLearner(classId: null | string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: { first_name: string; surname: string }) => {
      if (!classId) {
        throw new Error("Open a class first.");
      }
      return addLearner(classId, { first_name: name.first_name.trim(), surname: name.surname.trim() });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["learners", "class"] });
      void queryClient.invalidateQueries({ queryKey: ["class-sign-ins", classId] });
    },
  });
}
