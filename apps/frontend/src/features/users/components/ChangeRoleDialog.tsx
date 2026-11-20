import { useState } from "react";

import { errorDetail } from "@/shared/api/errors";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Field, FieldContent, FieldDescription, FieldLabel, FieldTitle } from "@/shared/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/shared/components/ui/radio-group";

import { useChangeUserRole } from "../hooks/useUsers";
import { STAFF_ROLE_DESCRIPTIONS, STAFF_ROLE_LABELS, STAFF_ROLES, type StaffRole, type UserSummary } from "../types";

/** Choose a staff member's role and save it; nothing changes until Save. */
export function ChangeRoleDialog({ user, onClose }: { user: UserSummary | null; onClose: () => void }) {
  return (
    <Dialog open={user !== null} onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent className="sm:max-w-lg">{user ? <ChangeRole user={user} onClose={onClose} /> : null}</DialogContent>
    </Dialog>
  );
}

function ChangeRole({ user, onClose }: { user: UserSummary; onClose: () => void }) {
  const change = useChangeUserRole();
  const [role, setRole] = useState(user.role as StaffRole);
  const name = user.full_name ?? user.email ?? "this user";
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
              <RadioGroupItem id={`role-${each}`} value={each} aria-label={STAFF_ROLE_LABELS[each]} />
            </Field>
          </FieldLabel>
        ))}
      </RadioGroup>
      {change.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {errorDetail(change.error, "The role did not change. Try again.")}
        </p>
      ) : null}
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={save} isLoading={change.isPending} disabled={role === user.role}>
          Save
        </Button>
      </DialogFooter>
    </>
  );
}
