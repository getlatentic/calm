import { useState } from "react";

type StoredRating = { submitted_at?: string | null; updated_at?: string | null };

/** Tracks whether this packet has a saved rating and when it was last saved. */
export function useSavedRating(existing: StoredRating | null | undefined) {
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const storedAt = existing?.submitted_at ?? existing?.updated_at ?? null;

  return {
    hasSavedRating: Boolean(existing) || savedAt !== null,
    lastSavedAt: savedAt ?? storedAt,
    markSaved: () => setSavedAt(new Date().toISOString()),
  };
}
