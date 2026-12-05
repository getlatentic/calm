import { ReactNode } from "react";

import { ReviewPackStepCard } from "./ReviewPackStepCard";
import { CandidateVersion } from "./h2StepModels";

function LearnerContext({ profile }: { profile: string }) {
  return (
    <div className="rounded-none border border-border bg-white px-3 py-3">
      <p className="text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
        Learner context in view
      </p>
      <p className="mt-2 text-sm font-semibold text-foreground">{profile}</p>
    </div>
  );
}

function MissingSection({ label }: { label: string }) {
  return (
    <div className="rounded-none border border-dashed border-destructive bg-destructive/10 p-4">
      <p className="text-sm font-semibold text-destructive">No section from this candidate</p>
      <p className="mt-1 text-sm text-foreground">
        {label} has no section for this objective. Penalise its lesson-goal score accordingly.
      </p>
    </div>
  );
}

function PaneFrame({
  title,
  headerDetail,
  children,
}: {
  title: string;
  headerDetail: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex h-full min-h-0 flex-col overflow-hidden rounded-none border border-border bg-muted">
      <header className="shrink-0 border-b border-border px-4 py-3">
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          One candidate version of this section for this learner.
        </p>
        {headerDetail && <div className="mt-3">{headerDetail}</div>}
      </header>
      <div className="min-h-0 p-4 min-[1200px]:overflow-y-auto">{children}</div>
    </section>
  );
}

function CandidateBody({ version }: { version: CandidateVersion }) {
  if (version.step) {
    return <ReviewPackStepCard step={version.step} tone="candidate" />;
  }
  return <MissingSection label={version.label} />;
}

/** One candidate's version of the section, with the learner's context above the first. */
export function CandidatePane({ version }: { version: CandidateVersion }) {
  return (
    <div className="min-w-0 xl:h-[70vh] xl:min-h-0 xl:flex-1">
      <PaneFrame
        headerDetail={version.learnerProfile && <LearnerContext profile={version.learnerProfile} />}
        title={version.label}
      >
        <CandidateBody version={version} />
      </PaneFrame>
    </div>
  );
}
