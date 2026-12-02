"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, MenuItem, TextField } from "@mui/material";
import { styled } from "@mui/material/styles";
import { rolesApi, RoleRequestError, type UserRoleAssignment } from "../roles/api";

const RoleSection = styled("section", { name: "RazethUserRoleAssignment", slot: "Root" })(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(2),
  minWidth: 0,
  marginBlockStart: theme.spacing(2),
  paddingBlockStart: theme.spacing(2),
  borderBlockStart: `1px solid ${(theme.vars ?? theme).palette.divider}`,
}));

export function useUserRoleAssignment(userId: string | undefined) {
  const client = useQueryClient();
  const queryKey = ["user-role-assignment", userId];
  const [draft, setDraft] = useState<{ roleId: number | null; version: number | null } | null>(null);
  const assignment = useQuery({
    queryKey,
    queryFn: ({ signal }) => rolesApi.userAssignment(userId ?? "", signal),
    enabled: Boolean(userId),
    retry: false,
  });
  const roles = useQuery({
    queryKey: ["admin-roles", "list"],
    queryFn: ({ signal }) => rolesApi.list(signal),
    enabled: assignment.data?.editable === true,
  });
  const save = useMutation({
    mutationFn: (input: NonNullable<typeof draft>) =>
      rolesApi.assignUserRole(userId ?? "", input.roleId, input.version),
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
  const changed = draft !== null && draft.roleId !== assignment.data?.roleId;
  const ready = assignment.data?.editable === true && !assignment.isFetching && !assignment.error && roles.isSuccess;
  return { assignment, roles, draft, setDraft, save, changed, ready };
}

export function UserRoleAssignmentForm({ editor, pending }: {
  editor: ReturnType<typeof useUserRoleAssignment>;
  pending: boolean;
}) {
  const { assignment, roles, draft, setDraft, save } = editor;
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
  return <RoleSection aria-label="Application role assignment" aria-busy={pending}>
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
  </RoleSection>;
}
