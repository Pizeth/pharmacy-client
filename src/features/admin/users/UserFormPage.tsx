"use client";
import { ResourceFormLoading } from "@/components/forms/ResourceFormLoading";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Stack } from "@mui/material";
import { useBreadcrumbLabel } from "@/components/layouts/breadcrumbLabels";
import { ResourcePage } from "@/components/layouts/ResourcePage";
import { useAdminAccess } from "../social/useAdminAccess";
import { usersApi, type AdminUser, type UserMode } from "./api";
import { UserForm } from "./UserForm";

function UserEditor({ mode, record, isSelf, actorId, error, retry, back }: {
  mode: UserMode;
  record?: AdminUser;
  isSelf: boolean;
  actorId?: string | number;
  error: Error | null;
  retry: () => void;
  back: () => void;
}) {
  if (error && !record) return <Alert severity="error" action={<Button onClick={retry}>Retry</Button>}>{error.message}</Alert>;
  if (mode === "delete" && isSelf) return <Alert severity="error">You cannot delete your own account here.</Alert>;
  if (mode !== "create" && !record) return <Alert severity="error">User not found.</Alert>;

  return <Stack spacing={2}>
    {error && <Alert severity="warning" action={<Button onClick={retry}>Retry</Button>}>Could not refresh user details. Your unsaved changes are still in the form.</Alert>}
    <UserForm mode={mode} record={record} actorId={actorId} onCancel={back} onSuccess={back} />
  </Stack>;
}

export function UserFormPage({ mode, id }: { mode: UserMode; id?: string }) {
  const access = useAdminAccess(); const router = useRouter();
  const validId = Boolean(id) && /^[a-zA-Z0-9_-]+$/.test(id ?? "");
  const user = useQuery({ queryKey: ["admin-users", "page-editor", mode, id], queryFn: () => usersApi.get(id!), enabled: access.allowed && mode !== "create" && validId, retry: false, gcTime: 0, refetchOnWindowFocus: false });
  const modeTitle = mode.charAt(0).toUpperCase() + mode.slice(1);
  useBreadcrumbLabel(`/admin/users/${mode}/${encodeURIComponent(id ?? "")}`, access.allowed && user.data ? `${modeTitle} ${user.data.name}` : undefined);
  const back = () => router.push("/admin/users");
  const isSelf = access.data?.id != null && user.data != null && String(user.data.id) === String(access.data?.id);
  const retry = () => { user.refetch().catch(console.error); };
  let content;
  if (access.isLoading || user.isLoading) content = <ResourceFormLoading />;
  else if (!access.allowed) content = <Alert severity="error">Administrator access is required.</Alert>;
  else if (mode !== "create" && !validId) content = <Alert severity="error">Invalid user ID.</Alert>;
  else content = <UserEditor key={`${mode}-${id ?? "new"}`} mode={mode} record={user.data} isSelf={isSelf} actorId={access.data?.id} error={user.error} retry={retry} back={back} />;
  return <ResourcePage surface="form" title={`${modeTitle} user`} maxWidth="xl">
    {content}
  </ResourcePage>;
}
