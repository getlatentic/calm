import { IntroHeader } from "./parts/IntroHeader";
import { MutedText } from "./parts/Text";
import { StudyForm, StudyPage } from "./parts/StudyForm";
import { useNewInvestigationForm } from "./useNewInvestigationForm";

/** Create a study: a name + optional description. Experiments are added afterwards. */
export default function NewInvestigationPage() {
  const form = useNewInvestigationForm();

  return (
    <StudyPage>
      <IntroHeader eyebrow="New study" eyebrowSize="normal" title="Create a study">
        <MutedText>
          A study groups experiments under a shared hypothesis — it can span several schools and
          subjects. Name it now; add experiments to it next.
        </MutedText>
      </IntroHeader>
      <StudyForm form={form} />
    </StudyPage>
  );
}
