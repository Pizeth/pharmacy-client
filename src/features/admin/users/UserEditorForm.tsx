"use client";
import { useQuery } from "@tanstack/react-query";
import { Alert, Button } from "@mui/material";
import { ResourceFormLoading } from "@/components/forms/ResourceFormLoading";
import { UserForm } from "./UserForm";
import { usersApi } from "./api";
import type { ComponentProps } from "react";
export function UserEditorForm(props: ComponentProps<typeof UserForm>) {
  const fresh = useQuery({ queryKey: ["admin-users", "dialog-editor", props.mode, props.record?.id],
    queryFn: () => usersApi.get(props.record!.id), enabled: props.mode !== "create" && !!props.record,
    gcTime: 0, refetchOnWindowFocus: false, retry: false });
  if (props.mode !== "create" && fresh.isLoading) return <ResourceFormLoading message="Loading user…" />;
  return <>
    {fresh.error && (
      <Alert severity={fresh.data ? "warning" : "error"} action={
        <Button disabled={fresh.isFetching} onClick={() => { fresh.refetch().catch(console.error); }}>Retry</Button>
      }>
        {fresh.data ? `Could not refresh user details. ${fresh.error.message}` : fresh.error.message}
      </Alert>
    )}
    {(props.mode === "create" || fresh.data) && <UserForm {...props} record={fresh.data} />}
  </>;
}
