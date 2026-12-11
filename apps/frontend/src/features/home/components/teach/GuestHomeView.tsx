import type { ReactNode } from "react";

import { HomeHeading, HomeLayout } from "@/features/class-home/components/HomeParts";
import { IdeaList } from "@/features/class-home/components/IdeaList";

import type { GuestHomeFacts } from "../../lib/guestHome";

import { GuestAskBox } from "./GuestAskBox";

const STAY = () => {};

type GuestHomeViewProps = {
  draft: string;
  /** The class's Home as it will open; null until it is known, or when it could not be looked up. */
  facts: GuestHomeFacts | null;
  /** How the class stands, under the box. */
  line: ReactNode;
  onType: (text: string) => void;
  /** The line under the heading: the class and term, once known. */
  subtitle: string;
};

/** A new class's Home, drawn before the class exists: the same heading, box and ideas, not yet open. */
export function GuestHomeView({ draft, facts, line, onType, subtitle }: GuestHomeViewProps) {
  const week = facts ? facts.week : null;
  return (
    <HomeLayout scope={null}>
      <HomeHeading title="What would you like to prepare?">{subtitle}</HomeHeading>
      <GuestAskBox text={draft} week={week} onType={onType} />
      {line}
      {facts && <IdeaList locked ideas={facts.ideas} leave={STAY} />}
    </HomeLayout>
  );
}
