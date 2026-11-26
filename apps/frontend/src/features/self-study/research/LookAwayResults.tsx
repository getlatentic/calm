import { Button } from "@/shared/components/ui/button";

import { LOOK_AWAY_SCRIPT, type scoreRecording } from "./lookAwayScript";

const pct = (share: number) => `${Math.round(share * 100)}%`;

/** The test's result: overall accuracy, then each cue with its seconds read right, wrong and not at all. */
export function LookAwayResults({ score, onDownload }: { score: ReturnType<typeof scoreRecording>; onDownload: () => void }) {
  return (
    <section className="grid gap-4 rounded-2xl border border-line bg-surface p-5" data-testid="look-away-results">
      <div className="grid gap-1">
        <h1 className="text-xl font-semibold text-ink">Result</h1>
        <p className="text-sm text-ink-2">
          Right on <b className="text-ink">{pct(score.accuracy)}</b> of the seconds the panel could judge. It could judge <b className="text-ink">{pct(score.judgedShare)}</b> of all seconds.
        </p>
      </div>
      <table className="w-full text-left text-sm">
        <thead className="text-xs text-ink-2">
          <tr>
            <th className="py-1 font-medium">Instruction</th>
            <th className="py-1 font-medium">Right</th>
            <th className="py-1 font-medium">Wrong</th>
            <th className="py-1 font-medium">Not sure</th>
            <th className="py-1 font-medium">Caught after</th>
          </tr>
        </thead>
        <tbody>
          {score.cues.map((cue, index) => (
            <tr key={cue.cue} className="border-t border-line">
              <td className="py-1.5 text-ink">{LOOK_AWAY_SCRIPT[index]?.instruction}</td>
              <td className="py-1.5">{cue.correct}</td>
              <td className="py-1.5">{cue.wrong}</td>
              <td className="py-1.5">{cue.unjudged}</td>
              <td className="py-1.5">{cue.expected === "on" ? "" : cue.caughtAfter === null ? "never" : `${cue.caughtAfter} s`}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Button className="justify-self-start" onClick={onDownload} data-testid="look-away-download">
        Download the recording
      </Button>
    </section>
  );
}
