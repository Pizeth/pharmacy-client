"use client";

import { useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, DialogActions, Stack, TextField, Typography } from "@mui/material";
import { BlockOutlined, LogoutOutlined, ShieldOutlined, VerifiedUserOutlined } from "@mui/icons-material";
import { FormDialog } from "@/components/forms/FormDialog";
import { rolesApi, RoleRequestError } from "../roles/api";
import { usersApi, type AdminUser } from "./api";
import { UserRoleAssignmentForm, useUserRoleAssignment } from "./UserRoleAssignmentForm";

export type AccountAction = "role" | "ban" | "unban" | "revoke";
export type AccountActionTarget = { action: AccountAction; user: AdminUser };

const accountActions = new Map<AccountAction, { label: string; icon: typeof ShieldOutlined; success: string; description: string }>([
  ["role", { label: "Change role", icon: ShieldOutlined, success: "Application role updated.", description: "Choose the application role for this account." }],
  ["ban", { label: "Ban user", icon: BlockOutlined, success: "User banned.", description: "This blocks sign-in until the account is unbanned and revokes existing sessions." }],
  ["unban", { label: "Unban user", icon: VerifiedUserOutlined, success: "User unbanned.", description: "This removes the ban and lets the user sign in if other account requirements are met." }],
  ["revoke", { label: "Revoke sessions", icon: LogoutOutlined, success: "All sessions revoked.", description: "This signs the user out of all active sessions. They can sign in again." }],
]);

export function getAccountAction(action: AccountAction) {
  const config = accountActions.get(action);
  if (!config) throw new Error("Unsupported account action.");
  return config;
}

export function useAccountActionPermissions(actorId: string | number | undefined, allowed: boolean) {
  const enabled = allowed && actorId != null;
  const role = useQuery({
    queryKey: ["admin-roles", "assignment-permission", actorId],
    queryFn: async ({ signal }) => (await rolesApi.metadata(signal)).canManage,
    enabled,
    retry: false,
  });
  const ban = useQuery({ queryKey: ["admin-users", "ban-permission", actorId], queryFn: () => usersApi.canBan(), enabled, retry: false });
  const revoke = useQuery({ queryKey: ["admin-users", "revoke-permission", actorId], queryFn: () => usersApi.canRevokeSessions(), enabled, retry: false });
  return { canChangeRole: enabled && role.data === true && !role.error, canBan: enabled && ban.data === true && !ban.error, canRevoke: enabled && revoke.data === true && !revoke.error };
}

export function UserAccountActionDialog({ target, onClose, onSuccess }: {
  target: AccountActionTarget;
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const { action, user } = target;
  const config = getAccountAction(action);
  const client = useQueryClient();
  const role = useUserRoleAssignment(action === "role" ? user.id : undefined);
  const [reason, setReason] = useState("");
  const securityAction = useMutation({
    mutationFn: () => {
      switch (action) {
        case "ban": return usersApi.ban(user.id, reason);
        case "unban": return usersApi.unban(user.id);
        case "revoke": return usersApi.revokeSessions(user.id);
        default: throw new Error("Unsupported account action.");
      }
    },
  });
  const [submitting, setSubmitting] = useState(false);
  const inFlight = useRef(false);
  const pending = submitting || role.save.isPending || securityAction.isPending;
  const draft = role.draft;
  const ready = action !== "role" || (role.ready && role.changed && draft !== null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || pending || !ready) return;
    inFlight.current = true;
    setSubmitting(true);
    try {
      if (action === "role" && draft) await role.save.mutateAsync({ ...draft, userId: user.id });
      else await securityAction.mutateAsync();
      await client.invalidateQueries({ queryKey: ["admin-users"] });
      onSuccess(config.success);
    } catch {
      // The mutation exposes its error in the dialog and retains the input for retry.
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }
  const Icon = config.icon;
  return <FormDialog open title={config.label} subtitle={user.name} icon={<Icon />} maxWidth="sm" pending={pending} onClose={onClose}>
    <Stack component="form" spacing={2} onSubmit={event => { submit(event).catch(console.error); }}>
      <Typography>{config.description}</Typography>
      {action === "role" && <>
        {role.assignment.isLoading && <Typography role="status">Loading application role…</Typography>}
        {(role.assignment.data?.editable === false || (role.assignment.error instanceof RoleRequestError && role.assignment.error.status === 403)) &&
          <Alert severity="warning">You cannot change this account’s application role.</Alert>}
        <UserRoleAssignmentForm editor={role} pending={pending} />
      </>}
      {action === "ban" && <TextField label="Ban reason (optional)" value={reason} onChange={event => { setReason(event.target.value); }} disabled={pending} fullWidth />}
      {securityAction.error && <Alert severity="error">{securityAction.error.message}</Alert>}
      <DialogActions>
        <Button type="button" onClick={onClose} disabled={pending}>Cancel</Button>
        <Button type="submit" variant="contained" color={action === "ban" || action === "revoke" ? "error" : "primary"} disabled={pending || !ready}>
          {action === "role" ? "Save role" : config.label}
        </Button>
      </DialogActions>
    </Stack>
  </FormDialog>;
}
