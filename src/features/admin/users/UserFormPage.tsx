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
import { OwnAvatarAction } from "./OwnAvatarAction";

const modeTitles = { create: "Create", edit: "Edit", delete: "Delete" };

function UserEditor({ mode, record, isSelf, error, retry, back }: {
  mode: UserMode;
  record?: AdminUser;
  isSelf: boolean;
  error: Error | null;
  retry: () => void;
  back: () => void;
}) {
  if (error && !record) return <Alert severity="error" action={<Button onClick={retry}>Retry</Button>}>{error.message}</Alert>;
  if (mode === "delete" && isSelf) return <Alert severity="error">You cannot delete your own account here.</Alert>;
  if (mode !== "create" && !record) return <Alert severity="error">User not found.</Alert>;

  return <Stack spacing={2}>
    {error && <Alert severity="warning" action={<Button onClick={retry}>Retry</Button>}>Could not refresh user details. Your unsaved changes are still in the form.</Alert>}
    {mode === "edit" && isSelf && record?.emailVerified === true &&
      <div><OwnAvatarAction user={record} /></div>}
    <UserForm mode={mode} record={record} onCancel={back} onSuccess={back} />
  </Stack>;
}

export function UserFormPage({ mode, id }: { mode: UserMode; id?: string }) {
  const access = useAdminAccess(); const router = useRouter();
  const validId = !!id && /^[a-zA-Z0-9_-]+$/.test(id);
  const user = useQuery({ queryKey: ["admin-users", "page-editor", mode, id], queryFn: () => usersApi.get(id!), enabled: access.allowed && mode !== "create" && validId, retry: false, gcTime: 0, refetchOnWindowFocus: false });
  useBreadcrumbLabel(`/admin/users/${mode}/${encodeURIComponent(id ?? "")}`, access.allowed && user.data ? `${modeTitles[mode]} ${user.data.name}` : undefined);
  const back = () => router.push("/admin/users");
  const isSelf = user.data != null && String(user.data.id) === String(access.data?.id);
  const retry = () => { user.refetch().catch(console.error); };
  return <ResourcePage surface="form" title={`${modeTitles[mode]} user`} maxWidth="xl">
    {access.isLoading || user.isLoading ? <ResourceFormLoading /> :
      !access.allowed ? <Alert severity="error">Administrator access is required.</Alert> :
      mode !== "create" && !validId ? <Alert severity="error">Invalid user ID.</Alert> :
      <UserEditor key={`${mode}-${id ?? "new"}`} mode={mode} record={user.data} isSelf={isSelf} error={user.error} retry={retry} back={back} />}
  </ResourcePage>;
}
