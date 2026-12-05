/** What `/research` shows for the signed-in role. */
export type ResearchHomeView =
  | { kind: "researcher" }
  | { kind: "teacher" }
  | { kind: "rater" }
  | { kind: "student" }
  | { kind: "noRole" };

export function resolveResearchHome(role: string): ResearchHomeView {
  switch (role) {
    case "research_manager":
      return { kind: "researcher" };
    case "teacher":
    case "admin":
      return { kind: "teacher" };
    case "rater":
      return { kind: "rater" };
    case "student":
      return { kind: "student" };
    default:
      return { kind: "noRole" };
  }
}
