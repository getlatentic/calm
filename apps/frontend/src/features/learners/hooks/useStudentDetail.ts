import { useState, useMemo } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";

import { learnerRecordQuery } from "../lib/learnerRecordQuery";
import { useForm, useWatch } from "react-hook-form";

import { apiFetch } from "@/shared/api/client";
import {
  LearnerProfile,
  LearnerFormState,
  SubjectOfferingCatalog,
  ClassResponse,
} from "../types";
import {
  emptyForm,
  mapProfileToForm,
  toApiPayload,
} from "../services/studentService";

/** A learner's record and the form that edits it; ``onSaved`` runs once a change is stored. */
export function useLearnerDetail(learnerId: string, onSaved?: () => void) {
  const [formError, setFormError] = useState<string | null>(null);

  const learnerQuery = useQuery(learnerRecordQuery(learnerId));
  const saved = useMemo(
    () => (learnerQuery.data ? mapProfileToForm(learnerQuery.data) : undefined),
    [learnerQuery.data],
  );
  // ``values`` keeps the form on the stored record, from its first render and after each save.
  const form = useForm<LearnerFormState>({ defaultValues: saved ?? emptyForm(), values: saved });

  const watchedGrade =
    useWatch({ control: form.control, name: "grade" }) || "SS1";
  const selectedFieldOfStudy =
    useWatch({ control: form.control, name: "field_of_study" }) ?? "";
  const watchedCoreSubjects = useWatch({
    control: form.control,
    name: "field_core_subjects",
  });
  const selectedCoreSubjects = useMemo(
    () => watchedCoreSubjects ?? [],
    [watchedCoreSubjects]
  );
  const selectedTradeSubject =
    useWatch({ control: form.control, name: "trade_subject" }) ?? "";

  // Queries
  const catalogQuery = useQuery({
    queryKey: ["subjectOfferings"],
    queryFn: () => apiFetch<SubjectOfferingCatalog>("/school/subject-offerings"),
  });

  const classesQuery = useQuery({
    queryKey: ["classes", watchedGrade],
    queryFn: () => {
      const params = new URLSearchParams();
      if (watchedGrade) params.set("grade", watchedGrade);
      return apiFetch<ClassResponse[]>(
        `/classes?${params.toString()}`
      );
    },
  });

  const classOptions = useMemo(() => {
    if (!classesQuery.data) return [];
    return classesQuery.data.map((c) => ({ value: c.id, label: c.name }));
  }, [classesQuery.data]);

  const fieldOptions = useMemo(() => {
    const catalog = catalogQuery.data?.fields_of_study ?? {};
    return selectedFieldOfStudy ? catalog[selectedFieldOfStudy] ?? [] : [];
  }, [catalogQuery.data, selectedFieldOfStudy]);

  const subjectSummary = useMemo(() => {
    if (!catalogQuery.data) return [];
    const compulsory = catalogQuery.data.core_compulsory_subjects ?? [];
    const core = selectedCoreSubjects ?? [];
    const trade = selectedTradeSubject ? [selectedTradeSubject] : [];
    return [
      ...compulsory.filter((subject) => subject !== "One Trade Subject"),
      ...core,
      ...trade,
    ];
  }, [catalogQuery.data, selectedCoreSubjects, selectedTradeSubject]);

  // Mutations
  const updateMutation = useMutation({
    mutationFn: (payload: LearnerFormState) =>
      apiFetch<LearnerProfile>(
        `/learners/${payload.student_id}`,
        {
          method: "PUT",
          body: JSON.stringify(toApiPayload(payload)),
        }
      ),
    onSuccess: () => {
      setFormError(null);
      void learnerQuery.refetch();
      onSaved?.();
    },

    onError: (error) => {
      setFormError(
        error instanceof Error ? error.message : "Failed to update learner."
      );
    },
  });

  const onSubmit = form.handleSubmit((values) => {
    updateMutation.mutate(values);
  });

  const toggleCoreSubject = (subject: string) => {
    const current = form.getValues("field_core_subjects") ?? [];
    if (current.includes(subject)) {
      form.setValue(
        "field_core_subjects",
        current.filter((item) => item !== subject)
      );
      return;
    }
    if (current.length >= 3) {
      setFormError("Select exactly 3 field core subjects.");
      return;
    }
    setFormError(null);
    form.setValue("field_core_subjects", [...current, subject]);
  };

  const handleFieldOfStudyChange = (nextField: string) => {
    const options = catalogQuery.data?.fields_of_study?.[nextField] ?? [];
    const currentCore = form.getValues("field_core_subjects") ?? [];
    form.setValue("field_of_study", nextField);
    form.setValue(
      "field_core_subjects",
      nextField
        ? currentCore.filter((subject) => options.includes(subject))
        : []
    );
  };

  return {
    form,
    learnerQuery,
    classOptions,
    fieldOptions,
    catalogQuery,
    formError,
    submitHandler: onSubmit,
    toggleCoreSubject,
    subjectSummary,
    isBusy: updateMutation.isPending,
    selectedCoreSubjects,
    selectedTradeSubject,
    handleFieldOfStudyChange,
  };
}
