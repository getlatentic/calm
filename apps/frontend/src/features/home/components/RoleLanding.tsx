import { ReactNode } from "react";

import { CardItem, CardList, RoleHeader, RoleMain, type LandingCard } from "./RoleParts";

/** One action card on a role-specific research home. */
export type { LandingCard };

type RoleLandingProps = {
  /** Eyebrow text — shows the role context, e.g. ``Teacher``. */
  eyebrow: string;
  /** H1, e.g. ``Welcome back, Aunty Blessing``. */
  title: string;
  /** One-line copy below the title. */
  lede: string;
  cards: LandingCard[];
  /** Optional content rendered between the header and the card grid (e.g. a
   *  "needs your attention" preview). */
  topContent?: ReactNode;
};

/** Shared layout for the non-researcher role homes — a header + a card grid. */
export function RoleLanding({
  eyebrow,
  title,
  lede,
  cards,
  topContent,
}: RoleLandingProps) {
  return (
    <RoleMain>
      <RoleHeader eyebrow={eyebrow} title={title} lede={lede} />

      {topContent}

      <CardList>
        {cards.map((card) => (
          <CardItem key={card.href} card={card} />
        ))}
      </CardList>
    </RoleMain>
  );
}
