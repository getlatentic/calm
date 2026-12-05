import { useState } from "react";

import { adultTickMissing, focusChoices, type FocusSource, resolveFocusStart } from "../services/focusChoice";

/** The focus-support dialog's picks: the gaze source, the adult box, and what Start does with them. */
export function useFocusChoice({
  onClose,
  onCamera,
  onRecorded,
}: {
  onCamera: () => void;
  onClose: () => void;
  onRecorded: () => void;
}) {
  const [source, setSource] = useState<FocusSource>("camera");
  const [adult, setAdult] = useState(false);
  const [nudged, setNudged] = useState(false);

  const start = () => {
    const next = resolveFocusStart(source, adult);
    if (next === "recorded") {
      onRecorded();
    } else if (next === "camera") {
      onCamera();
    } else {
      setNudged(true);
    }
  };

  return {
    choices: focusChoices(source),
    pick: setSource,
    isCamera: source === "camera",
    adult,
    setAdult,
    missingTick: adultTickMissing(source, nudged, adult),
    start,
    changeOpen: (next: boolean) => {
      if (!next) {
        onClose();
      }
    },
  };
}
