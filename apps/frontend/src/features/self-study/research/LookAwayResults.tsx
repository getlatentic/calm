import { Button } from "@/shared/components/ui/button";

import { caughtLabel, type scoreRecording } from "./lookAwayScript";

const pct = (share: number) => `${Math.round(share * 100)}%`;

/** The test's result: overall accuracy, then each cue with its seconds read right, wrong and not at all. */
export function LookAwayResults({
  score,
  onDownload,
}: {
  onDownload: () => void;
  score: ReturnType<typeof scoreRecording>;
}) {
  return (
    <section className="border-line bg-surface grid gap-4 rounded-2xl border p-5" data-testid="look-away-results">
      <div className="grid gap-1">
        <h1 className="text-ink text-xl font-semibold">Result</h1>
        <p className="text-ink-2 text-sm">
          Right on <b className="text-ink">{pct(score.accuracy)}</b> of the seconds the panel could judge. It could
          judge <b className="text-ink">{pct(score.judgedShare)}</b> of all seconds.
        </p>
      </div>
      <table className="w-full text-left text-sm">
        <thead className="text-ink-2 text-xs">
          <tr>
            <th className="py-1 font-medium">Instruction</th>
            <th className="py-1 font-medium">Right</th>
            <th className="py-1 font-medium">Wrong</th>
            <th className="py-1 font-medium">Not sure</th>
            <th className="py-1 font-medium">Caught after</th>
          </tr>
        </thead>
        <tbody>
          {score.cues.map((cue) => (
            <tr key={cue.cue} className="border-line border-t">
              <td className="text-ink py-1.5">{cue.instruction}</td>
              <td className="py-1.5">{cue.correct}</td>
              <td className="py-1.5">{cue.wrong}</td>
              <td className="py-1.5">{cue.unjudged}</td>
              <td className="py-1.5">{caughtLabel(cue)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Button className="justify-self-start" data-testid="look-away-download" onClick={onDownload}>
        Download the recording
      </Button>
    </section>
  );
}
