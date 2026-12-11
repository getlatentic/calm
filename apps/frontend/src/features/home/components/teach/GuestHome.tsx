import { useRef } from "react";

import { HOME_DRAFT } from "@/features/class-home/lib/homeAsk";
import { useSearchParams } from "@/shared/router";

import { useGuestClass } from "../../api/guestClass";
import { useGuestTeacher } from "../../hooks/useGuestTeacher";
import { guestHomeFacts, guestSubtitle } from "../../lib/guestHome";
import { GuestHomeView } from "./GuestHomeView";
import { OpeningLine, Waiting } from "./OpeningLine";

const KEEP_TYPING = () => {};

/** The class's Home as it will open, from the template, and the line under its heading. */
function useGuestHomeFacts() {
  const guestClass = useGuestClass();
  const facts = guestClass.data ? guestHomeFacts(guestClass.data) : null;
  return { facts, subtitle: guestSubtitle(facts, guestClass.isLoading) };
}

/**
 * Home as a visitor first sees it, while their free class is made behind it; ``onOpened`` once it
 * exists, when the class's own Home takes this one's place.
 */
export function GuestHome({ onOpened }: { onOpened: () => void }) {
  const check = useRef<HTMLDivElement>(null);
  const view = useGuestTeacher(check, onOpened);
  const home = useGuestHomeFacts();
  return (
    <GuestHomeView
      draft={view.draft}
      facts={home.facts}
      line={<OpeningLine check={check} view={view} />}
      subtitle={home.subtitle}
      onType={view.type}
    />
  );
}

/** The same Home while the class's own loads, with what the visitor typed, so nothing jumps. */
export function OpeningHome() {
  const home = useGuestHomeFacts();
  const draft = useSearchParams().get(HOME_DRAFT) ?? "";
  return (
    <GuestHomeView
      draft={draft}
      facts={home.facts}
      line={<Waiting>Opening your class…</Waiting>}
      subtitle={home.subtitle}
      onType={KEEP_TYPING}
    />
  );
}
