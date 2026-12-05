import { useMutation, useQuery, type UseQueryResult } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useForm, type UseFormReturn, useWatch } from "react-hook-form";

import { apiFetch } from "@/shared/api/client";

import type { ClassResponse, LearnerFormState, LearnerProfile, SubjectOfferingCatalog } from "../types";

import { learnerRecordQuery } from "../lib/learnerRecordQuery";
import { coreSubjectsOf, keepCoreSubjects, subjectSummaryOf, toggleCorePick } from "../lib/learnerSubjects";
import { emptyForm, mapProfileToForm, toApiPayload } from "../services/studentService";

type SetFormError = (message: null | string) => void;

function useLearnerForm(learnerQuery: UseQueryResult<LearnerProfile>) {
  const saved = useMemo(
    () => (learnerQuery.data ? mapProfileToForm(learnerQuery.data) : undefined),
    [learnerQuery.data],
  );
  // ``values`` keeps the form on the stored record, from its first render and after each save.
  return useForm<LearnerFormState>({ defaultValues: saved ?? emptyForm(), values: saved });
}

function useWatchedChoices(form: UseFormReturn<LearnerFormState>) {
  const grade = useWatch({ control: form.control, name: "grade" }) || "SS1";
  const fieldOfStudy = useWatch({ control: form.control, name: "field_of_study" }) ?? "";
  const watchedCore = useWatch({ control: form.control, name: "field_core_subjects" });
  const tradeSubject = useWatch({ control: form.control, name: "trade_subject" }) ?? "";
  const coreSubjects = useMemo(() => watchedCore ?? [], [watchedCore]);
  return { grade, fieldOfStudy, coreSubjects, tradeSubject };
}

function useClassOptions(grade: string) {
  const classesQuery = useQuery({
    queryKey: ["classes", grade],
    queryFn: () => apiFetch<ClassResponse[]>(`/classes?${new URLSearchParams({ grade }).toString()}`),
  });
  return useMemo(
    () => (classesQuery.data ?? []).map((c) => ({ value: c.id, label: c.name })),
    [classesQuery.data],
  );
}

function useSaveLearner(learnerQuery: UseQueryResult<LearnerProfile>, setFormError: SetFormError, onSaved?: () => void) {
  return useMutation({
    mutationFn: (payload: LearnerFormState) =>
      apiFetch<LearnerProfile>(`/learners/${payload.student_id}`, {
        method: "PUT",
        body: JSON.stringify(toApiPayload(payload)),
      }),
    onSuccess: () => {
      setFormError(null);
      void learnerQuery.refetch();
      onSaved?.();
    },
    onError: (error) => {
      setFormError(error instanceof Error ? error.message : "Failed to update learner.");
    },
  });
}

function useCoreSubjectEdits(
  form: UseFormReturn<LearnerFormState>,
  catalog: SubjectOfferingCatalog | undefined,
  setFormError: SetFormError,
) {
  const toggleCoreSubject = (subject: string) => {
    const pick = toggleCorePick(form.getValues("field_core_subjects") ?? [], subject);
    if (pick.kind === "full") {
      setFormError("Select exactly 3 field core subjects.");
      return;
    }
    if (pick.kind === "added") setFormError(null);
    form.setValue("field_core_subjects", pick.subjects);
  };
  const handleFieldOfStudyChange = (nextField: string) => {
    const offered = coreSubjectsOf(catalog, nextField);
    const current = form.getValues("field_core_subjects") ?? [];
    form.setValue("field_of_study", nextField);
    form.setValue("field_core_subjects", keepCoreSubjects(current, offered));
  };
  return { toggleCoreSubject, handleFieldOfStudyChange };
}

/** A learner's record and the form that edits it; ``onSaved`` runs once a change is stored. */
export function useLearnerDetail(learnerId: string, onSaved?: () => void) {
  const [formError, setFormError] = useState<null | string>(null);
  const learnerQuery = useQuery(learnerRecordQuery(learnerId));
  const form = useLearnerForm(learnerQuery);
  const choices = useWatchedChoices(form);
  const classOptions = useClassOptions(choices.grade);
  const catalogQuery = useQuery({
    queryKey: ["subjectOfferings"],
    queryFn: () => apiFetch<SubjectOfferingCatalog>("/school/subject-offerings"),
  });
  const updateMutation = useSaveLearner(learnerQuery, setFormError, onSaved);
  const edits = useCoreSubjectEdits(form, catalogQuery.data, setFormError);

  return {
    form,
    learnerQuery,
    catalogQuery,
    formError,
    classOptions,
    fieldOptions: coreSubjectsOf(catalogQuery.data, choices.fieldOfStudy),
    subjectSummary: subjectSummaryOf(catalogQuery.data, choices.coreSubjects, choices.tradeSubject),
    submitHandler: form.handleSubmit((values) => updateMutation.mutate(values)),
    isBusy: updateMutation.isPending,
    selectedCoreSubjects: choices.coreSubjects,
    selectedTradeSubject: choices.tradeSubject,
    ...edits,
  };
}
