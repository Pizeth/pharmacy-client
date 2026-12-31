"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Alert, Button, Stack, Typography } from "@mui/material";
import EditOutlined from "@mui/icons-material/EditOutlined";
import NextLink from "next/link";
import { useBreadcrumbLabel } from "@/components/layouts/breadcrumbLabels";
import { ResourceRecordPage } from "@/components/Tables/ResourceRecordPage";
import { useAdminAccess } from "../social/useAdminAccess";
import { usersApi } from "./api";
import { UserRecordContent } from "./UserRecordContent";
import { getAccountAction, UserAccountActionDialog, useAccountActionPermissions, type AccountAction, type AccountActionTarget } from "./UserAccountActions";
export function UserRecordPage({ id }: { id: string }) {
  const access = useAdminAccess();
  const [target, setTarget] = useState<AccountActionTarget | null>(null);
  const [notice, setNotice] = useState("");
  const { canChangeRole, canBan, canRevoke } = useAccountActionPermissions(access.data?.id, access.allowed);
  const valid = /^[a-zA-Z0-9_-]+$/.test(id);
  const query = useQuery({ queryKey: ["admin-users", "detail", id], queryFn: ({ signal }) => usersApi.detail(id, signal), enabled: access.allowed && valid, retry: false });
  useBreadcrumbLabel(`/admin/users/${encodeURIComponent(id)}`, access.allowed ? query.data?.name : undefined);
  const error = !valid ? "Invalid user ID." : !access.isLoading && !access.allowed ? "Administrator access is required." : query.error?.message;
  const user = query.data;
  const isSelf = access.data?.id != null && user != null && String(user.id) === String(access.data?.id);
  const securityActions: AccountAction[] = [];
  if (user && !isSelf) {
    if (canBan) securityActions.push(user.banned ? "unban" : "ban");
    if (canRevoke) securityActions.push("revoke");
  }
  const editHref = `/admin/users/edit/${encodeURIComponent(id)}`;
  const actionButton = (action: AccountAction) => {
    if (!user) return null;
    const { label, icon: Icon } = getAccountAction(action);
    return <Button key={action} variant="outlined" color={action === "ban" || action === "revoke" ? "error" : "inherit"}
      startIcon={<Icon />} onClick={() => { setTarget({ action, user }); }}>{label}</Button>;
  };
  return <ResourceRecordPage title="User profile" subtitle="Personal information, account details and connected services." backHref="/admin/users" editHref={editHref} loading={access.isLoading || query.isLoading} error={error} onRetry={() => { if (valid && access.allowed) query.refetch().catch(console.error); }}>
    {user && <UserRecordContent user={user} isSelf={isSelf} canManageRole={(access.data?.role ?? "").split(",").some(role => /^(super|sys|system)[_-]?admin$/i.test(role.trim()))}
      accountActions={<Stack spacing={1} component="section" aria-label="Profile and role">
        <Typography component="h3" variant="subtitle2">Profile and role</Typography>
        {notice && <Alert severity="success" onClose={() => { setNotice(""); }}>{notice}</Alert>}
        <Button component={NextLink} href={editHref} variant="outlined" color="inherit" startIcon={<EditOutlined />}>Edit profile</Button>
        {canChangeRole && !isSelf && actionButton("role")}
      </Stack>}
      securityActions={securityActions.map(actionButton)} />}
    {target && <UserAccountActionDialog target={target} onClose={() => { setTarget(null); }} onSuccess={message => {
      setTarget(null);
      setNotice(message);
    }} />}
  </ResourceRecordPage>;
}
