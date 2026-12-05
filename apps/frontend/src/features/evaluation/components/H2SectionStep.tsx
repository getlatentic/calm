import { H2PacketHeader } from "./H2PacketHeader";
import { H2RatingBand, RatingGroup } from "./H2RatingBand";
import { H2SectionRatingStrip } from "./H2SectionRatingStrip";
import { SectionStepModel } from "./h2StepModels";
import { CandidatePane } from "./H2WorkspacePane";

/** One section: the candidate versions side by side at full width, with the rating band below. */
export function H2SectionStep({ model }: { model: SectionStepModel }) {
  return (
    <>
      <H2PacketHeader {...model.header} />
      <section className="rounded-none border border-border bg-white p-3 min-[1200px]:flex-1 min-[1200px]:min-h-0 min-[1200px]:overflow-y-auto">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 xl:flex-row">
            {model.versions.map((version) => (
              <CandidatePane key={version.id} version={version} />
            ))}
          </div>
          <H2RatingBand band={model.band}>
            {model.groups.map((group) => (
              <RatingGroup key={group.id} status={group.status} title={group.label}>
                <H2SectionRatingStrip control={model.control} namePrefix={group.namePrefix} />
              </RatingGroup>
            ))}
          </H2RatingBand>
        </div>
      </section>
    </>
  );
}
