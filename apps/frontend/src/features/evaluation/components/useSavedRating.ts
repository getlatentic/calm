import { useState } from "react";

type StoredRating = { submitted_at?: null | string; updated_at?: null | string };

/** Tracks whether this packet has a saved rating and when it was last saved. */
export function useSavedRating(existing: null | StoredRating | undefined) {
  const [savedAt, setSavedAt] = useState<null | string>(null);
  const storedAt = existing?.submitted_at ?? existing?.updated_at ?? null;

  return {
    hasSavedRating: Boolean(existing) || savedAt !== null,
    lastSavedAt: savedAt ?? storedAt,
    markSaved: () => setSavedAt(new Date().toISOString()),
  };
}
