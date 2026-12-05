import { NewExperimentForm, NewExperimentHeader, NewExperimentLayout } from "./parts/NewExperimentForm";
import { useNewExperimentForm } from "./useNewExperimentForm";

/** Renders the selector-driven experiment creation flow (filed into a study). */
export function NewExperimentPage() {
  const page = useNewExperimentForm();

  return (
    <NewExperimentLayout>
      <NewExperimentHeader />
      <NewExperimentForm page={page} />
    </NewExperimentLayout>
  );
}
