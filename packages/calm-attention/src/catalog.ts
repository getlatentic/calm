/** What CALM has approved: the only material a recommendation may point at. */

export type ActionKind =
  | "reread"
  | "worked_example"
  | "practice"
  | "hint"
  | "recap"
  | "extension"
  | "noticing_support";

export interface ApprovedAction {
  id: string;
  kind: ActionKind;
  label: string;
  /** Approved wording shown with the action, where it has any. */
  body?: string;
  sectionId?: string;
  objectiveId?: string;
  /** The material version this action was approved for. */
  approvedVersion: string;
  status: "approved" | "withdrawn";
}

export interface ApprovedCatalog {
  materialVersion: string;
  actions: ApprovedAction[];
}

/** An action may reach a learner only while approved and for the version being studied. */
export function usable(catalog: ApprovedCatalog, action: ApprovedAction): boolean {
  return action.status === "approved" && action.approvedVersion === catalog.materialVersion;
}

export function findAction(
  catalog: ApprovedCatalog,
  match: { kind: ActionKind | readonly ActionKind[]; sectionId?: string | undefined; objectiveId?: string | undefined },
): ApprovedAction | undefined {
  const kinds = Array.isArray(match.kind) ? match.kind : [match.kind];
  return catalog.actions.find(
    (a) =>
      usable(catalog, a) &&
      (kinds as readonly string[]).includes(a.kind) &&
      (match.sectionId === undefined || a.sectionId === match.sectionId) &&
      (match.objectiveId === undefined || a.objectiveId === match.objectiveId),
  );
}
