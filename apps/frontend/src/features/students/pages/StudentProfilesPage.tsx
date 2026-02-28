"use client";

import { useStudentManagement } from "../hooks/useStudentManagement";
import { StudentLibrary } from "../components/StudentLibrary";
import { StudentForm } from "../components/StudentForm";

export default function StudentProfilesPage() {
  const {
    form,
    filterGrade,
    setFilterGrade,
    filterTrack,
    setFilterTrack,
    filterClassId,
    setFilterClassId,
    studentsQuery,
    classOptions,
    fieldOptions,
    catalogQuery,
    selectedStudentId,
    formError,
    submitHandler,
    handleSelectStudent,
    handleNewStudent,
    toggleCoreSubject,
    subjectSummary,
    isBusy,
    selectedCoreSubjects,
    handleFieldOfStudyChange,
  } = useStudentManagement();

  return (
    <main className="page students h-screen flex flex-col overflow-hidden">
      <header className="generator__header animate-fade-up shrink-0 p-6 pb-2">
        <div>
          <div className="pill">Phase 3 · Student Profiles</div>
          <h1>Define students, subject tracks, and personalization inputs.</h1>
          <p>
            Assign field-of-study subjects plus a trade subject to enable
            per-student packs.
          </p>
        </div>
      </header>

      <section className="flex-1 min-h-0 p-6 pt-2">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full">
          {/* Sidebar: Library */}
          <div className="col-span-1 lg:col-span-4 h-full min-h-0">
            <StudentLibrary
              filterGrade={filterGrade}
              setFilterGrade={setFilterGrade}
              filterTrack={filterTrack}
              setFilterTrack={setFilterTrack}
              filterClassId={filterClassId}
              setFilterClassId={setFilterClassId}
              classOptions={classOptions}
              studentsData={studentsQuery.data}
              loading={studentsQuery.isLoading}
              error={studentsQuery.isError}
              selectedStudentId={selectedStudentId}
              onSelect={handleSelectStudent}
              onNew={handleNewStudent}
            />
          </div>

          {/* Main: Form */}
          <div className="col-span-1 lg:col-span-8 h-full min-h-0">
            <StudentForm
              form={form}
              onSubmit={submitHandler}
              isBusy={isBusy}
              selectedStudentId={selectedStudentId}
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
        </div>
      </section>
    </main>
  );
}
