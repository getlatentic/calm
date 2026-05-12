import { ReactNode } from "react";

type RatingAppLayoutProps = {
  children: ReactNode;
};

/** Owns the packet-only route group without adding extra workspace chrome. */
export default function RatingAppLayout({ children }: RatingAppLayoutProps) {
  return children;
}
