"use client";

import { useLearnerManagement } from "../hooks/useStudentManagement";
import { StudentLibrary } from "../components/StudentLibrary";
import { StudentForm } from "../components/StudentForm";

export function LearnerProfilesPage() {
  const {
    form,
    filterGrade,
    setFilterGrade,
    filterTrack,
    setFilterTrack,
    filterClassId,
    setFilterClassId,
    learnersQuery,
    classOptions,
    fieldOptions,
    catalogQuery,
    selectedLearnerId,
    formError,
    submitHandler,
    handleSelectStudent,
    handleNewLearner,
    toggleCoreSubject,
    subjectSummary,
    isBusy,
    selectedCoreSubjects,
    handleFieldOfStudyChange,
  } = useLearnerManagement();

  return (
    <main className="page students h-screen flex flex-col overflow-hidden">
      <header className="generator__header animate-fade-up shrink-0 p-6 pb-2">
        <div>
          <div className="pill">Phase 3 · Learner Profiles</div>
          <h1>Define learners, subject tracks, and personalization inputs.</h1>
          <p>
            Assign field-of-study subjects plus a trade subject to enable
            per-learner packs.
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
              studentsData={learnersQuery.data}
              loading={learnersQuery.isLoading}
              error={learnersQuery.isError}
              selectedLearnerId={selectedLearnerId}
              onSelect={handleSelectStudent}
              onNew={handleNewLearner}
            />
          </div>

          {/* Main: Form */}
          <div className="col-span-1 lg:col-span-8 h-full min-h-0">
            <StudentForm
              form={form}
              onSubmit={submitHandler}
              isBusy={isBusy}
              selectedLearnerId={selectedLearnerId}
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
