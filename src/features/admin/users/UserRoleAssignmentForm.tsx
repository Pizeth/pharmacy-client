"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, MenuItem, TextField } from "@mui/material";
import { styled } from "@mui/material/styles";
import { FormActions } from "@/components/forms/FormActions";
import { rolesApi, RoleRequestError, type UserRoleAssignment } from "../roles/api";
import { Form } from "../social/styles";

const RoleForm = styled(Form, { name: "RazethUserRoleAssignment", slot: "Root" })(({ theme }) => ({
  minWidth: 0,
  marginBlockStart: theme.spacing(2),
  paddingBlockStart: theme.spacing(2),
  borderBlockStart: `1px solid ${(theme.vars ?? theme).palette.divider}`,
}));

export function UserRoleAssignmentForm({ userId, identityPending, runSubmission }: {
  userId: string;
  identityPending: boolean;
  runSubmission: (saveRole: () => Promise<unknown>) => Promise<void>;
}) {
  const client = useQueryClient();
  const queryKey = ["user-role-assignment", userId];
  const [draft, setDraft] = useState<{ roleId: number | null; version: number | null } | null>(null);
  const assignment = useQuery({
    queryKey,
    queryFn: ({ signal }) => rolesApi.userAssignment(userId, signal),
    retry: false,
  });
  const roles = useQuery({
    queryKey: ["admin-roles", "list"],
    queryFn: ({ signal }) => rolesApi.list(signal),
    enabled: assignment.data?.editable === true,
  });
  const save = useMutation({
    mutationFn: (input: NonNullable<typeof draft>) =>
      rolesApi.assignUserRole(userId, input.roleId, input.version),
    onSuccess: async (result: UserRoleAssignment) => {
      await client.cancelQueries({ queryKey, exact: true });
      client.setQueryData(queryKey, result);
      setDraft(null);
      await Promise.all([
        client.invalidateQueries({ queryKey: ["admin-users"] }),
        client.invalidateQueries({ queryKey: ["admin-roles"] }),
      ]);
    },
  });
  const pending = identityPending || save.isPending;
  if (assignment.error instanceof RoleRequestError && assignment.error.status === 403) return null;
  if (assignment.error) return <Alert severity="error" action={
    <Button type="button" color="inherit" disabled={pending || assignment.isFetching} onClick={async () => { await assignment.refetch(); }}>
      Retry loading assignment
    </Button>
  }>Could not load the application role.</Alert>;
  if (!assignment.data?.editable) return null;

  const current = assignment.data;
  const roleId = draft ? draft.roleId : current.roleId;
  const options = (roles.data ?? []).filter(role => role.isEnabled && !role.isProtected);
  const canSubmit = draft && roleId !== current.roleId && roles.isSuccess && !pending && !assignment.isFetching;
  return <RoleForm aria-label="Application role assignment" aria-busy={pending} onSubmit={async event => {
    event.preventDefault();
    if (!canSubmit) return;
    try {
      await runSubmission(() => save.mutateAsync(draft));
    } catch {
      // The mutation error is displayed below the role field.
    }
  }}>
    <TextField select fullWidth label="Application role" value={roleId ?? ""} disabled={!roles.isSuccess || pending}
      slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
      onChange={event => {
        save.reset();
        setDraft({ roleId: event.target.value ? Number(event.target.value) : null, version: current.version });
      }}>
      <MenuItem value="">No application role</MenuItem>
      {roleId !== null && !options.some(role => role.id === roleId) &&
        <MenuItem value={roleId} disabled>Current role</MenuItem>}
      {options.map(role => <MenuItem key={role.id} value={role.id}>{role.name}</MenuItem>)}
    </TextField>
    {roles.error && <Alert severity="error" action={
      <Button type="button" color="inherit" disabled={pending || roles.isFetching} onClick={async () => { await roles.refetch(); }}>
        Retry loading roles
      </Button>
    }>Could not load available roles.</Alert>}
    {save.error && <Alert severity="error">{save.error.message}</Alert>}
    {save.error instanceof RoleRequestError && save.error.status === 409 &&
      <Button type="button" disabled={pending} onClick={() => {
        setDraft(null);
        save.reset();
        assignment.refetch().catch(() => undefined);
      }}>Reload role</Button>}
    {save.isSuccess && <Alert severity="success">Application role saved.</Alert>}
    <FormActions>
      <Button type="submit" variant="contained" disabled={!canSubmit}>Save role</Button>
    </FormActions>
  </RoleForm>;
}
