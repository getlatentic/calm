import { useState, useMemo, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";

import { useTeacher } from "@/features/personalization/context/TeacherContext";
import { apiFetch } from "@/shared/api/client";
import {
  StudentProfile,
  StudentFormState,
  SubjectCatalog,
  ClassResponse,
} from "../types";

export const emptyForm = (
  defaults?: Partial<StudentFormState>
): StudentFormState => ({
  student_id: "",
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

export function useStudentManagement() {
  const { currentWorkspace } = useTeacher();
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(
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
  const form = useForm<StudentFormState>({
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
    queryKey: ["subjectCatalog"],
    queryFn: () => apiFetch<SubjectCatalog>("/personalization/subjects"),
  });

  const studentsQuery = useQuery({
    queryKey: ["students", filterGrade, filterTrack, filterClassId],
    queryFn: () => {
      const params = new URLSearchParams();
      if (filterGrade) params.set("grade", filterGrade);
      if (filterTrack) params.set("track", filterTrack);
      if (filterClassId) params.set("class_id", filterClassId);
      const query = params.toString();
      return apiFetch<StudentProfile[]>(
        `/personalization/students${query ? `?${query}` : ""}`
      );
    },
  });

  const classesQuery = useQuery({
    queryKey: ["classes", filterGrade],
    queryFn: () => {
      const params = new URLSearchParams();
      if (filterGrade) params.set("grade", filterGrade);
      return apiFetch<ClassResponse[]>(
        `/personalization/classes?${params.toString()}`
      );
    },
  });

  // Derived Data
  const selectedStudent = useMemo(
    () =>
      studentsQuery.data?.find(
        (student) => student.student_id === selectedStudentId
      ) ?? null,
    [studentsQuery.data, selectedStudentId]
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
    mutationFn: (payload: StudentFormState) =>
      apiFetch<StudentProfile>("/personalization/students", {
        method: "POST",
        body: JSON.stringify(payloadForApi(payload)),
      }),
    onSuccess: (student) => {
      setFormError(null);
      setSelectedStudentId(student.student_id);
      studentsQuery.refetch();
    },
    onError: (error) => {
      setFormError(
        error instanceof Error ? error.message : "Failed to create student."
      );
    },
  });

  const updateMutation = useMutation({
    mutationFn: (payload: StudentFormState) =>
      apiFetch<StudentProfile>(
        `/personalization/students/${payload.student_id}`,
        {
          method: "PUT",
          body: JSON.stringify(payloadForApi(payload)),
        }
      ),
    onSuccess: (student) => {
      setFormError(null);
      setSelectedStudentId(student.student_id);
      studentsQuery.refetch();
    },
    onError: (error) => {
      setFormError(
        error instanceof Error ? error.message : "Failed to update student."
      );
    },
  });

  // Helpers
  const payloadForApi = (payload: StudentFormState) => ({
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

  const handleSelectStudent = (student: StudentProfile) => {
    setSelectedStudentId(student.student_id);
    setFormError(null);
    form.reset({
      student_id: student.student_id,
      full_name: student.full_name,
      grade: student.grade,
      track: student.track,
      class_id: student.class_id ?? "",
      field_of_study: student.field_of_study ?? "",
      trade_subject: student.trade_subject ?? "",
      field_core_subjects: student.field_core_subjects ?? [],
      language_level: student.language_level ?? "",
      pace_preference: student.pace_preference ?? "",
      time_budget_minutes: student.time_budget_minutes?.toString() ?? "",
    });
  };

  const handleNewStudent = () => {
    setSelectedStudentId(null);
    setFormError(null);
    form.reset(
      emptyForm({
        grade: filterGrade || "SS1",
        track: filterTrack || "General",
      })
    );
  };

  const onSubmit = form.handleSubmit((values) => {
    if (selectedStudent) {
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
    studentsQuery,
    classesQuery,
    classOptions,
    fieldOptions,
    catalogQuery,
    selectedStudent,
    selectedStudentId,
    formError,
    setFormError,
    submitHandler: onSubmit,
    handleSelectStudent,
    handleNewStudent,
    toggleCoreSubject,
    subjectSummary,
    isBusy: createMutation.isPending || updateMutation.isPending,
    selectedCoreSubjects,
    selectedTradeSubject,
    handleFieldOfStudyChange,
  };
}
