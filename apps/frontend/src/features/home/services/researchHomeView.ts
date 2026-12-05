/** What `/research` shows for the signed-in role. */
export type ResearchHomeView =
  | { kind: "noRole" }
  | { kind: "rater" }
  | { kind: "researcher" }
  | { kind: "student" }
  | { kind: "teacher" };

export function resolveResearchHome(role: string): ResearchHomeView {
  switch (role) {
    case "admin":
    case "teacher":
      return { kind: "teacher" };
    case "rater":
      return { kind: "rater" };
    case "research_manager":
      return { kind: "researcher" };
    case "student":
      return { kind: "student" };
    default:
      return { kind: "noRole" };
  }
}
