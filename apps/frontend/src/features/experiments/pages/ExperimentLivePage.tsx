import { useExperiment } from "../hooks/useExperiments";
import { useSyntheticLog } from "../hooks/useSyntheticLog";
import { EndedNotice } from "./parts/EndedNotice";
import { TabPage } from "./parts/Layout";
import { ActivityLog, ConnectionStatus } from "./parts/LiveParts";

/** Live tab: the realtime event stream of a running synthetic test. */
export default function ExperimentLivePage({ experimentId }: { experimentId: string }) {
  const { entries, connected } = useSyntheticLog(experimentId);
  const ended = useExperiment(experimentId).data?.lifecycle_status === "ended";
  if (ended) {
    return <EndedNotice />;
  }

  return (
    <TabPage gap={3}>
      <ConnectionStatus connected={connected} />
      <ActivityLog entries={entries} />
    </TabPage>
  );
}
