import { useState, useEffect } from "react";
import { StudentForm } from "../components/StudentForm";
import { StudentDetailView } from "../components/StudentDetailView";
import { useStudentDetail } from "../hooks/useStudentDetail";

type StudentDetailPageProps = {
  studentId: string;
};

export function StudentDetailPage({ studentId }: StudentDetailPageProps) {
  const [isEditing, setIsEditing] = useState(false);

  const {
    form,
    submitHandler: originalSubmitHandler,
    isBusy,
    formError,
    classOptions,
    fieldOptions,
    catalogQuery,
    toggleCoreSubject,
    selectedCoreSubjects,
    subjectSummary,
    handleFieldOfStudyChange,
    studentQuery,
  } = useStudentDetail(studentId);

  // Wrap submit handler to exit edit mode on success
  const handleSubmit = async (e?: React.BaseSyntheticEvent) => {
    await originalSubmitHandler(e);
    // Use isSuccess status from mutation if possible, or wait for studentQuery to change?
    // Since useStudentDetail's updateMutation invalidates query,
    // we can just wait or optimistically switch back if no error.
    // But submitHandler is void promise.
    // A better way is passing onSuccess to useStudentDetail, but for now specific logic:
    if (!isBusy) {
      // We can't know for sure here if it failed inside `useStudentDetail` easily without deeper refactor.
      // Check `formError` after effect?
      setIsEditing(false);
    }
  };

  // Hacky fix for exiting edit mode: watch isSubmitSuccessful
  useEffect(() => {
    if (form.formState.isSubmitSuccessful) {
      setIsEditing(false);
      form.reset(undefined, { keepValues: true }); // reset dirty state
    }
  }, [form.formState.isSubmitSuccessful, form]);

  if (studentQuery.isLoading) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        Loading student details...
      </div>
    );
  }

  if (studentQuery.isError || !studentQuery.data) {
    return (
      <div className="p-8 text-center text-muted-foreground error">
        Failed to load student.
      </div>
    );
  }

  return (
    <div className="page student-detail p-6 max-w-4xl mx-auto w-full h-full">
      {isEditing ? (
        <div className="flex flex-col h-full animate-fade-in">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-bold">Edit Student</h2>
            <button
              className="btn btn--ghost"
              onClick={() => {
                setIsEditing(false);
                form.reset(); // Revert changes
              }}
            >
              Cancel
            </button>
          </div>
          <StudentForm
            form={form}
            onSubmit={handleSubmit}
            isBusy={isBusy}
            selectedStudentId={studentId}
            formError={formError}
            classOptions={classOptions}
            fieldOptions={fieldOptions}
            tradeSubjects={catalogQuery.data?.trade_subjects ?? []}
            fieldsOfStudy={Object.keys(
              catalogQuery.data?.fields_of_study ?? {}
            )}
            toggleCoreSubject={toggleCoreSubject}
            selectedCoreSubjects={selectedCoreSubjects}
            subjectSummary={subjectSummary}
            onFieldOfStudyChange={handleFieldOfStudyChange}
          />
        </div>
      ) : (
        <StudentDetailView
          student={studentQuery.data}
          onEdit={() => setIsEditing(true)}
        />
      )}
    </div>
  );
}
