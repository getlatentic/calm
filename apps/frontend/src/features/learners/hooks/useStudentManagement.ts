import { useState, useMemo, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";

import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import { apiFetch } from "@/shared/api/client";
import {
  LearnerProfile,
  LearnerFormState,
  SubjectOfferingCatalog,
  ClassResponse,
} from "../types";

export const emptyForm = (
  defaults?: Partial<LearnerFormState>
): LearnerFormState => ({
  student_id: "",
  code: "",
  full_name: "",
  grade: "SS1",
  track: "General",
  class_id: "",
  field_of_study: "",
  trade_subject: "",
  field_core_subjects: [],
  language_level: "",
  pace_preference: "",
  time_budget_minutes: "",
  ...defaults,
});

export function useLearnerManagement() {
  const { currentWorkspace } = useTeachingWorkspace();
  const [selectedLearnerId, setSelectedLearnerId] = useState<string | null>(
    null
  );
  const [formError, setFormError] = useState<string | null>(null);

  // Filters
  const [filterGrade, setFilterGrade] = useState("SS1");
  const [filterTrack, setFilterTrack] = useState("General");
  const [filterClassId, setFilterClassId] = useState("");

  // Sync workspace grade
  useEffect(() => {
    if (currentWorkspace?.grade_level) {
      setFilterGrade(currentWorkspace.grade_level);
    }
  }, [currentWorkspace]);

  // Form
  const form = useForm<LearnerFormState>({
    defaultValues: emptyForm(),
  });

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

  const learnersQuery = useQuery({
    queryKey: ["learners", filterGrade, filterTrack, filterClassId],
    queryFn: () => {
      const params = new URLSearchParams();
      if (filterGrade) params.set("grade", filterGrade);
      if (filterTrack) params.set("track", filterTrack);
      if (filterClassId) params.set("class_id", filterClassId);
      const query = params.toString();
      return apiFetch<LearnerProfile[]>(`/learners${query ? `?${query}` : ""}`);
    },
  });

  const classesQuery = useQuery({
    queryKey: ["schoolClasses", filterGrade],
    queryFn: () => {
      const params = new URLSearchParams();
      if (filterGrade) params.set("grade", filterGrade);
      return apiFetch<ClassResponse[]>(
        `/school/classes?${params.toString()}`
      );
    },
  });

  // Derived Data
  const selectedLearner = useMemo(
    () =>
      learnersQuery.data?.find(
        (student) => student.student_id === selectedLearnerId
      ) ?? null,
    [learnersQuery.data, selectedLearnerId]
  );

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
  const createMutation = useMutation({
    mutationFn: (payload: LearnerFormState) =>
      apiFetch<LearnerProfile>("/learners", {
        method: "POST",
        body: JSON.stringify(payloadForApi(payload)),
      }),
    onSuccess: (student) => {
      setFormError(null);
      setSelectedLearnerId(student.student_id);
      learnersQuery.refetch();
    },
    onError: (error) => {
      setFormError(error instanceof Error ? error.message : "Failed to create learner.");
    },
  });

  const updateMutation = useMutation({
    mutationFn: (payload: LearnerFormState) =>
      apiFetch<LearnerProfile>(`/learners/${payload.student_id}`, {
        method: "PUT",
        body: JSON.stringify(payloadForApi(payload)),
      }),
    onSuccess: (student) => {
      setFormError(null);
      setSelectedLearnerId(student.student_id);
      learnersQuery.refetch();
    },
    onError: (error) => {
      setFormError(error instanceof Error ? error.message : "Failed to update learner.");
    },
  });

  // Helpers
  const payloadForApi = (payload: LearnerFormState) => ({
    student_id: payload.student_id, // Only for create, ignored on update usually (or handled by route)
    full_name: payload.full_name,
    grade: payload.grade,
    track: payload.track,
    class_id: payload.class_id || null,
    field_of_study: payload.field_of_study || null,
    trade_subject: payload.trade_subject || null,
    field_core_subjects: payload.field_core_subjects.length
      ? payload.field_core_subjects
      : null,
    language_level: payload.language_level || null,
    pace_preference: payload.pace_preference || null,
    time_budget_minutes: payload.time_budget_minutes
      ? Number(payload.time_budget_minutes)
      : null,
  });

  const handleSelectStudent = (learner: LearnerProfile) => {
    setSelectedLearnerId(learner.student_id);
    setFormError(null);
    form.reset({
      student_id: learner.student_id,
      full_name: learner.full_name,
      grade: learner.grade,
      track: learner.track,
      class_id: learner.class_id ?? "",
      field_of_study: learner.field_of_study ?? "",
      trade_subject: learner.trade_subject ?? "",
      field_core_subjects: learner.field_core_subjects ?? [],
      language_level: learner.language_level ?? "",
      pace_preference: learner.pace_preference ?? "",
      time_budget_minutes: learner.time_budget_minutes?.toString() ?? "",
    });
  };

  const handleNewLearner = () => {
    setSelectedLearnerId(null);
    setFormError(null);
    form.reset(
      emptyForm({
        grade: filterGrade || "SS1",
        track: filterTrack || "General",
      })
    );
  };

  const onSubmit = form.handleSubmit((values) => {
    if (selectedLearner) {
      updateMutation.mutate(values);
    } else {
      createMutation.mutate(values);
    }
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
    filterGrade,
    setFilterGrade,
    filterTrack,
    setFilterTrack,
    filterClassId,
    setFilterClassId,
    learnersQuery,
    classesQuery,
    classOptions,
    fieldOptions,
    catalogQuery,
    selectedLearner,
    selectedLearnerId,
    formError,
    setFormError,
    submitHandler: onSubmit,
    handleSelectStudent,
    handleNewLearner,
    toggleCoreSubject,
    subjectSummary,
    isBusy: createMutation.isPending || updateMutation.isPending,
    selectedCoreSubjects,
    selectedTradeSubject,
    handleFieldOfStudyChange,
  };
}
