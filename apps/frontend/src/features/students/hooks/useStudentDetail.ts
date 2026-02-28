import { useState, useMemo, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { useRouter } from "next/navigation";

import { useTeacher } from "@/features/personalization/context/TeacherContext";
import { apiFetch } from "@/shared/api/client";
import {
  StudentProfile,
  StudentFormState,
  SubjectCatalog,
  ClassResponse,
} from "../types";
import {
  emptyForm,
  mapProfileToForm,
  toApiPayload,
} from "../services/studentService";

export function useStudentDetail(studentId?: string) {
  const router = useRouter();
  const { currentWorkspace } = useTeacher();
  const [formError, setFormError] = useState<string | null>(null);

  const form = useForm<StudentFormState>({
    defaultValues: emptyForm(),
  });

  // Fetch Student Data if ID provided
  const studentQuery = useQuery({
    queryKey: ["student", studentId],
    queryFn: () =>
      apiFetch<StudentProfile>(`/personalization/students/${studentId}`),
    enabled: !!studentId && studentId !== "new",
  });

  // Populate form on load
  useEffect(() => {
    if (studentQuery.data) {
      form.reset(mapProfileToForm(studentQuery.data));
    } else if (!studentId) {
      // Initialize for new student with workspace defaults
      form.reset(
        emptyForm({
          grade: currentWorkspace?.grade_level || "SS1",
        })
      );
    }
  }, [studentQuery.data, studentId, currentWorkspace, form]);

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

  // Auto-generate Code from Name for new students
  const watchedFullName = useWatch({
    control: form.control,
    name: "full_name",
  });

  useEffect(() => {
    // Only auto-generate if we are creating a new student (no props ID or "new")
    // and the user hasn't manually edited the Code (we assume strict auto-gen for now)
    const isNew = !studentId || studentId === "new";
    if (isNew && watchedFullName) {
      const slug = watchedFullName
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9\s-]/g, "") // remove special chars
        .replace(/\s+/g, "-"); // replace spaces with hyphens

      form.setValue("code", slug);
    }
  }, [watchedFullName, studentId, form]);

  // Queries
  const catalogQuery = useQuery({
    queryKey: ["subjectCatalog"],
    queryFn: () => apiFetch<SubjectCatalog>("/personalization/subjects"),
  });

  const classesQuery = useQuery({
    queryKey: ["classes", watchedGrade],
    queryFn: () => {
      const params = new URLSearchParams();
      if (watchedGrade) params.set("grade", watchedGrade);
      return apiFetch<ClassResponse[]>(
        `/personalization/classes?${params.toString()}`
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
  const createMutation = useMutation({
    mutationFn: (payload: StudentFormState) =>
      apiFetch<StudentProfile>("/personalization/students", {
        method: "POST",
        body: JSON.stringify(toApiPayload(payload)),
      }),
    onSuccess: (student) => {
      setFormError(null);
      // Redirect to the new student's detail page (using Code or ID? Backend returns ID)
      // We should probably redirect to the Code if we want friendly URLs,
      // but the route accepts both. Let's redirect to code if available, else ID.
      const redirectId = student.code || student.student_id;
      router.replace(`/teacher/students/${redirectId}`);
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
          body: JSON.stringify(toApiPayload(payload)),
        }
      ),
    onSuccess: () => {
      setFormError(null);
      // Invalidate query to refresh data
      studentQuery.refetch();
    },

    onError: (error) => {
      setFormError(
        error instanceof Error ? error.message : "Failed to update student."
      );
    },
  });

  const onSubmit = form.handleSubmit((values) => {
    if (studentId && studentId !== "new") {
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
    studentQuery,
    classOptions,
    fieldOptions,
    catalogQuery,
    formError,
    submitHandler: onSubmit,
    toggleCoreSubject,
    subjectSummary,
    isBusy: createMutation.isPending || updateMutation.isPending,
    selectedCoreSubjects,
    selectedTradeSubject,
    handleFieldOfStudyChange,
  };
}
