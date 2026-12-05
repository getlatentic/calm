import { useQuery } from "@tanstack/react-query";

import { useMyWorkspaces, useWorkspaceTeaching } from "@/features/workspaces/useWorkspaces";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { ErrorMessage } from "@/shared/components/ui/ErrorMessage";
import { assertNever } from "@/shared/lib/assertNever";

import { getCurricula } from "./api";
import { Notice, SetupHeading, SetupLayout } from "./ClassSetupParts";
import { SetupForm } from "./SetupForm";
import { resolveSetupView, type SetupView } from "./setupView";

export const CLASS_SETUP_PATH = "/app/setup";

function SetupBody({ view }: { view: SetupView }) {
  switch (view.kind) {
    case "failed":
      return <ErrorMessage>Setup could not be loaded. Reload the page.</ErrorMessage>;
    case "loading":
      return <ContentSkeleton label="Loading" />;
    case "needsOwner":
      return <Notice>Ask your workspace's owner to set up a class.</Notice>;
    case "noCurriculum":
      return <Notice>No curriculum is ready to set up a class from.</Notice>;
    case "form":
      return <SetupForm workspaceId={view.workspaceId} curricula={view.curricula} classes={view.classes} />;
    default:
      return assertNever(view);
  }
}

/** ``/app/setup``: the owner of a workspace sets up a class from a curriculum. */
export function ClassSetupPage() {
  const workspaces = useMyWorkspaces();
  const curricula = useQuery({ queryKey: ["curricula"], queryFn: getCurricula });
  const owned = workspaces.data?.find((workspace) => workspace.role === "owner");
  const { teaching } = useWorkspaceTeaching(owned?.id ?? "");
  const view = resolveSetupView({
    failed: workspaces.isError || curricula.isError,
    workspacesLoaded: Boolean(workspaces.data),
    curricula: curricula.data,
    ownedId: owned?.id ?? null,
    teaching,
  });

  return (
    <SetupLayout>
      <SetupHeading title="Set up a class" lede="It gets the curriculum's scheme of work for every term." />
      <SetupBody view={view} />
    </SetupLayout>
  );
}
