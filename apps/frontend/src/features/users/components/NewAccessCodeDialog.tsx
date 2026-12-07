import { errorDetail } from "@/shared/api/errors";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";

import type { UserSummary } from "../types";

import { useIssueAccessCode } from "../hooks/useUsers";
import { userName } from "../services/userView";
import { AccessCodeReveal } from "./AccessCodeReveal";

function AskFooter({ isMaking, onMake, onClose }: { isMaking: boolean; onClose: () => void; onMake: () => void }) {
  return (
    <DialogFooter>
      <Button variant="outline" onClick={onClose}>
        Cancel
      </Button>
      <Button isLoading={isMaking} onClick={onMake}>
        Make code
      </Button>
    </DialogFooter>
  );
}

function DoneFooter({ onClose }: { onClose: () => void }) {
  return (
    <DialogFooter>
      <Button onClick={onClose}>Done</Button>
    </DialogFooter>
  );
}

function NewAccessCode({ user, onClose }: { onClose: () => void; user: UserSummary }) {
  const issue = useIssueAccessCode();
  const code = issue.data?.access_code;
  const footer = code ? (
    <DoneFooter onClose={onClose} />
  ) : (
    <AskFooter isMaking={issue.isPending} onClose={onClose} onMake={() => issue.mutate(user.id)} />
  );
  return (
    <>
      <DialogHeader>
        <DialogTitle>New access code for {userName(user)}</DialogTitle>
        <DialogDescription>
          A study account, a plugin or the MCP server signs in with it. Any old code stops working.
        </DialogDescription>
      </DialogHeader>
      {code && <AccessCodeReveal code={code} />}
      {issue.isError && (
        <p className="text-sm text-destructive" role="alert">
          {errorDetail(issue.error, "No code was made. Try again.")}
        </p>
      )}
      {footer}
    </>
  );
}

/** Makes a user a new access code and shows it once. */
export function NewAccessCodeDialog({ user, onClose }: { onClose: () => void; user: null | UserSummary }) {
  const isOpen = user !== null;
  const handleOpenChange = (open: boolean) => {
    if (!open) {
      onClose();
    }
  };
  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogContent>{user && <NewAccessCode key={user.id} user={user} onClose={onClose} />}</DialogContent>
    </Dialog>
  );
}
