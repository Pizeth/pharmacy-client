"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, MenuItem, TextField } from "@mui/material";
import { rolesApi, RoleRequestError, type UserRoleAssignment } from "../roles/api";
import { Form } from "../social/styles";

export function UserRoleAssignmentForm({ userId, onPendingChange }: { userId: string; onPendingChange: (pending: boolean) => void }) {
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
      client.setQueryData(queryKey, result);
      setDraft(null);
      await Promise.all([
        client.invalidateQueries({ queryKey: ["admin-users"] }),
        client.invalidateQueries({ queryKey: ["admin-roles"] }),
      ]);
    },
  });
  useEffect(() => { onPendingChange(save.isPending); }, [onPendingChange, save.isPending]);
  if (assignment.error instanceof RoleRequestError && assignment.error.status === 403) return null;
  if (assignment.error) return <Alert severity="error">Could not load the application role.</Alert>;
  if (!assignment.data?.editable) return null;

  const current = assignment.data;
  const roleId = draft ? draft.roleId : current.roleId;
  const options = (roles.data ?? []).filter(role => role.isEnabled && !role.isProtected);
  return <Form onSubmit={event => {
    event.preventDefault();
    if (draft && !save.isPending) save.mutate(draft);
  }}>
    <TextField select label="Application role" value={roleId ?? ""} disabled={!roles.isSuccess || save.isPending}
      onChange={event => {
        save.reset();
        setDraft({ roleId: event.target.value ? Number(event.target.value) : null, version: current.version });
      }}>
      <MenuItem value="">No application role</MenuItem>
      {roleId !== null && !options.some(role => role.id === roleId) &&
        <MenuItem value={roleId} disabled>Current role</MenuItem>}
      {options.map(role => <MenuItem key={role.id} value={role.id}>{role.name}</MenuItem>)}
    </TextField>
    {roles.error && <Alert severity="error">Could not load available roles.</Alert>}
    {save.error && <Alert severity="error">{save.error.message}</Alert>}
    {save.error instanceof RoleRequestError && save.error.status === 409 &&
      <Button type="button" onClick={() => {
        setDraft(null);
        save.reset();
        assignment.refetch().catch(() => undefined);
      }}>Reload role</Button>}
    {save.isSuccess && <Alert severity="success">Application role saved.</Alert>}
    <Button type="submit" variant="contained" disabled={!draft || roleId === current.roleId || save.isPending || assignment.isFetching}>Save role</Button>
  </Form>;
}
