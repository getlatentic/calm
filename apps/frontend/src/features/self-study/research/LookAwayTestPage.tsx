import { useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Label } from "@/shared/components/ui/label";
import { AttentionModals } from "@/shared/components/attention/AttentionModals";
import { useAttentionAgent } from "@/shared/hooks/attention/useAttentionAgent";
import { noteToManifest } from "@/shared/lib/attention/noteLesson";
import { saveBlob } from "@/shared/lib/saveBlob";
import { cn } from "@/shared/lib/utils";
import { SelfStudyShell } from "@/features/self-study/components/SelfStudyShell";

import { LOOK_AWAY_SCRIPT, scoreRecording } from "./lookAwayScript";
import { LookAwayResults } from "./LookAwayResults";
import { PASSAGE } from "./passage";
import { useLookAwayRecording } from "./useLookAwayRecording";

const MANIFEST = noteToManifest({ artefact_id: "look-away-test", plan_version_id: "look-away-test", subtopic: PASSAGE.title, steps: [PASSAGE.step] });

/**
 * The scripted look-away test: with the live camera on, the learner follows on-screen cues (read,
 * look at the phone, turn the head, close the eyes, step away) for about three minutes, and each
 * second the panel's reading is recorded against the cue. The result shows how often the reading
 * was right, and downloads as a file. Nothing is uploaded.
 */
export function LookAwayTestPage() {
  const passage = useRef<HTMLElement>(null);
  const agent = useAttentionAgent({ manifest: MANIFEST, learnerKey: "look-away-test", content: passage, currentSectionId: PASSAGE.step.step_id, onGoToSection: () => undefined });
  const { session, state } = agent;
  const [adult, setAdult] = useState(false);
  const [nudged, setNudged] = useState(false);
  const running = state.phase === "active" && state.sensor.kind === "camera";
  const run = useLookAwayRecording(session, LOOK_AWAY_SCRIPT, running);
  const score = useMemo(() => scoreRecording(LOOK_AWAY_SCRIPT, run.rows), [run.rows]);
  const { closeReview } = agent;

  // The camera goes off as soon as the last cue has been read.
  useEffect(() => {
    if (!run.done) return;
    session.finish();
    closeReview();
  }, [run.done, session, closeReview]);

  const begin = () => {
    if (!adult) return setNudged(true);
    session.begin();
    void agent.camera.start();
  };
  const download = () => {
    const file = {
      test: "look-away",
      version: 1,
      savedAt: new Date().toISOString(),
      browser: navigator.userAgent,
      screen: { width: window.innerWidth, height: window.innerHeight },
      script: LOOK_AWAY_SCRIPT,
      rows: run.rows,
      score,
      events: session.recorder.events,
    };
    saveBlob(new Blob([JSON.stringify(file, null, 2)], { type: "application/json" }), `calm-look-away-test-${new Date().toISOString().slice(0, 16)}.json`);
  };

  return (
    <SelfStudyShell title="Look-away test" sidebarOpen={false}>
      <div className="mx-auto grid w-full max-w-[45rem] content-start gap-5 px-4 py-6 sm:px-6 lg:py-8">
        {state.phase === "idle" ? (
          <section className="grid justify-items-start gap-3 rounded-2xl border border-line bg-surface p-5" data-testid="look-away-intro">
            <h1 className="text-xl font-semibold text-ink">Look-away test</h1>
            <p className="text-sm text-ink-2">
              About three minutes with your live camera. Follow each instruction on screen: read, look at your phone, turn your head, close your eyes, step away. Each second, what the panel reads is
              recorded against what you were asked to do. No video is saved, and the result stays on this device unless you download it.
            </p>
            <Label
              className={cn(
                "items-start gap-2 rounded-lg border p-3 text-sm font-normal text-ink-2 has-data-checked:border-accent has-data-checked:bg-accent-soft",
                nudged && !adult ? "border-warning bg-warning-tint" : "border-line",
              )}
            >
              <Checkbox checked={adult} onCheckedChange={(value) => setAdult(value === true)} data-testid="look-away-adult" />
              <span>I am 18 or older and I agree to use my camera for this.</span>
            </Label>
            {nudged && !adult ? (
              <p role="alert" className="text-[13px] font-semibold text-warning-ink">
                ↑ Tick this first
              </p>
            ) : null}
            <Button onClick={begin} data-testid="look-away-start">
              Start the test
            </Button>
          </section>
        ) : null}

        {running && !run.done ? <CueBanner instruction={run.cue?.instruction ?? "Read the passage"} secondsLeft={run.secondsLeft} /> : null}

        {run.done ? (
          <LookAwayResults score={score} onDownload={download} />
        ) : (
          <article ref={passage} className="grid gap-3 rounded-2xl border border-line bg-surface p-6 text-[15px] leading-relaxed text-ink" data-testid="look-away-passage">
            <h2 className="text-lg font-semibold">{PASSAGE.title}</h2>
            {PASSAGE.paragraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </article>
        )}
      </div>
      <AttentionModals agent={agent} />
    </SelfStudyShell>
  );
}

function CueBanner({ instruction, secondsLeft }: { instruction: string; secondsLeft: number }) {
  return (
    <div className="sticky top-0 z-20 flex items-center justify-between gap-4 rounded-2xl bg-ink px-5 py-4 text-white shadow-lg" role="status" aria-live="assertive" data-testid="look-away-cue">
      <p className="text-xl font-semibold">{instruction}</p>
      <p className="text-3xl font-semibold tabular-nums">{secondsLeft}</p>
    </div>
  );
}
