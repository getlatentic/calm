import { useRef } from "react";

import { AdultConsent } from "@/features/self-study/components/FocusChoiceParts";
import { SelfStudyShell } from "@/features/self-study/components/SelfStudyShell";
import { HintText } from "@/features/self-study/components/Text";
import { AttentionModals } from "@/shared/components/attention/AttentionModals";
import { Button } from "@/shared/components/ui/button";
import { assertNever } from "@/shared/lib/assertNever";

import { CueBanner, IntroCard, Passage, TestLayout } from "./LookAwayParts";
import { LookAwayResults } from "./LookAwayResults";
import { useLookAwayTest } from "./useLookAwayTest";

type BodyProps = { passage: React.RefObject<HTMLElement | null>; test: ReturnType<typeof useLookAwayTest> };

function TestBody({ test, passage }: BodyProps) {
  const { view } = test;
  switch (view.kind) {
    case "done": {
      return <LookAwayResults score={test.score} onDownload={test.download} />;
    }
    case "intro": {
      return (
        <>
          <IntroCard>
            <HintText>
              About three minutes with your live camera. Follow each instruction on screen: read, look at your phone,
              turn your head, close your eyes, step away. Each second, what the panel reads is recorded against what you
              were asked to do. No video is saved, and the result stays on this device unless you download it.
            </HintText>
            <AdultConsent adult={test.adult} missing={test.missingTick} onChange={test.setAdult} />
            <Button data-testid="look-away-start" onClick={test.begin}>
              Start the test
            </Button>
          </IntroCard>
          <Passage passageRef={passage} />
        </>
      );
    }
    case "running": {
      return (
        <>
          <CueBanner instruction={view.instruction} secondsLeft={view.secondsLeft} />
          <Passage passageRef={passage} />
        </>
      );
    }
    case "setup": {
      return <Passage passageRef={passage} />;
    }
    default: {
      return assertNever(view);
    }
  }
}

/**
 * The scripted look-away test: with the live camera on, the learner follows on-screen cues (read,
 * look at the phone, turn the head, close the eyes, step away) for about three minutes, and each
 * second the panel's reading is recorded against the cue. The result shows how often the reading
 * was right, and downloads as a file. Nothing is uploaded.
 */
export function LookAwayTestPage() {
  const passage = useRef<HTMLElement>(null);
  const test = useLookAwayTest(passage);
  return (
    <SelfStudyShell sidebarOpen={false} title="Look-away test">
      <TestLayout>
        <TestBody passage={passage} test={test} />
      </TestLayout>
      <AttentionModals agent={test.agent} />
    </SelfStudyShell>
  );
}
