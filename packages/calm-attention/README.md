# @calm/attention

CALM's adaptive attention agent. It reads gaze and face statistics while a learner works through a note, proposes a neutral check-in when a window looks off-task, learns from the learner's own answers, helps them regulate, and suggests changes that fit them.

The package is plain TypeScript. It imports no framework, reads no clock and makes no network call: the host supplies gaze samples, a clock, storage and the drawing of prompts. `apps/frontend` is the host for the student revision note (`features/student/components/attention`).

## What it does

| Part         | Behaviour                                                                                                                                                                                                                                                                          |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Detect       | A logistic model over window statistics (gaze away, lost tracking, face absent, head turn, eye closure, gaze spread, blinks). It starts from a cautious prior and is refitted to the learner's answers.                                                                            |
| Learn        | Each thought-probe answer labels the window before it. A random probe has full weight. An answer after a check-in or a self-report has half weight, because those windows were selected. "Unsure" is ignored. An L2 pull to the prior keeps a few answers from swinging the model. |
| Regulate     | After a drift report the learner sees support taken from the note: reread, worked example, practice, a noticing pause, or carry on. The option marked first is what has helped this learner at least twice, or what they chose to prefer.                                          |
| Be proactive | The decider proposes check-ins. A learner can ask for a break at the time their attention usually drifts.                                                                                                                                                                          |
| Suggest      | At the end of a session: offer a support first, offer a break at a set minute, ask about attention less or more often. Each comes with its evidence and applies only when the learner says so.                                                                                     |

A check-in is a neutral question. The agent never states that a learner is mind wandering. Only what the learner reports can change a recommendation; a gaze window alone cannot.

## Safeguards that always apply

A decider can only propose. The trigger then applies these gates, and any of them keeps the agent silent: no consent, poor calibration, tab hidden, note out of view, learner typing an answer, another prompt open, the cooldown, and the per-session limit. A learner can pause at any time.

## Using it

```ts
import { AdaptiveDecider, LearnerModel, Session, seeded, freshSeed } from "@calm/attention";

const learner = new LearnerModel(storedProfile, (profile) => keep(profile));
const session = new Session({
  manifest, // sections and the approved actions the agent may recommend
  sessionId: crypto.randomUUID(),
  now: () => performance.now(),
  newId: () => crypto.randomUUID(),
  random: seeded(freshSeed()),
  store, // receives each event
  learner,
  decider: () => new AdaptiveDecider(learner),
});
```

The host calls `session.tick()` about twice a second, feeds gaze samples through a `GazeSensor`, tells the session where the note is on screen (`setContext`), which section the learner is in (`enterSection`), and draws `session.getState().overlay`.

## Data

The profile (labelled windows, what helped, preferences) belongs on the learner's device. A session export never contains it. Session events hold times relative to the start, window statistics and answers. They hold no gaze coordinates, images or landmarks.

`evaluate(observationsOf(...))` scores the fixed rule, the model with no history and the model fitted on every other answer (leave one out) against the learner's own answers. It reports when there are too few answers of either kind (`MIN_PER_CLASS`).

## Limits

Nothing here shows that the learned model detects mind wandering better than the fixed rule. That needs labelled sessions from real learners. The labels are self-reports, and a learner who stares at the text while thinking of something else is invisible to every signal used here.
