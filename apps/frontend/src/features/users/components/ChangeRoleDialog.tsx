import { useState } from "react";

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
import { Field, FieldContent, FieldDescription, FieldLabel, FieldTitle } from "@/shared/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/shared/components/ui/radio-group";

import { useChangeUserRole } from "../hooks/useUsers";
import { userName } from "../services/userView";
import { STAFF_ROLE_DESCRIPTIONS, STAFF_ROLE_LABELS, STAFF_ROLES, type StaffRole, type UserSummary } from "../types";

function ChangeRole({ user, onClose }: { onClose: () => void; user: UserSummary }) {
  const change = useChangeUserRole();
  const [role, setRole] = useState(user.role as StaffRole);
  const name = userName(user);
  const unchanged = role === user.role;
  const save = () => change.mutate({ userId: user.id, role }, { onSuccess: onClose });

  return (
    <>
      <DialogHeader>
        <DialogTitle>Change {name}&apos;s role</DialogTitle>
        <DialogDescription>Their role decides what they can open and change in CALM.</DialogDescription>
      </DialogHeader>
      <RadioGroup aria-label="Role" value={role} onValueChange={(next) => setRole(next as StaffRole)}>
        {STAFF_ROLES.map((each) => (
          <FieldLabel key={each} htmlFor={`role-${each}`}>
            <Field orientation="horizontal">
              <FieldContent>
                <FieldTitle>{STAFF_ROLE_LABELS[each]}</FieldTitle>
                <FieldDescription>{STAFF_ROLE_DESCRIPTIONS[each]}</FieldDescription>
              </FieldContent>
              <RadioGroupItem aria-label={STAFF_ROLE_LABELS[each]} id={`role-${each}`} value={each} />
            </Field>
          </FieldLabel>
        ))}
      </RadioGroup>
      {change.isError && (
        <p className="text-sm text-destructive" role="alert">
          {errorDetail(change.error, "The role did not change. Try again.")}
        </p>
      )}
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button disabled={unchanged} isLoading={change.isPending} onClick={save}>
          Save
        </Button>
      </DialogFooter>
    </>
  );
}

/** Choose a staff member's role and save it; nothing changes until Save. */
export function ChangeRoleDialog({ user, onClose }: { onClose: () => void; user: null | UserSummary }) {
  const isOpen = user !== null;
  const handleOpenChange = (open: boolean) => {
    if (!open) {
      onClose();
    }
  };
  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg">{user && <ChangeRole user={user} onClose={onClose} />}</DialogContent>
    </Dialog>
  );
}
