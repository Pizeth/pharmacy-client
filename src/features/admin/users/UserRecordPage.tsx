"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Alert, Button, Stack } from "@mui/material";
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
  const isSelf = String(access.data?.id) === id;
  const actions: AccountAction[] = [];
  if (user && !isSelf) {
    if (canChangeRole) actions.push("role");
    if (canBan) actions.push(user.banned ? "unban" : "ban");
    if (canRevoke) actions.push("revoke");
  }
  return <ResourceRecordPage title="User profile" subtitle="Personal information, account details and connected services." backHref="/admin/users" editHref={`/admin/users/edit/${encodeURIComponent(id)}`} loading={access.isLoading || query.isLoading} error={error} onRetry={() => { if (valid && access.allowed) void query.refetch(); }}>
    {user && <UserRecordContent user={user} isSelf={isSelf} canManageRole={(access.data?.role ?? "").split(",").some(role => /^(super|sys|system)[_-]?admin$/i.test(role.trim()))}
      accountActions={<Stack spacing={1}>
        {notice && <Alert severity="success" onClose={() => { setNotice(""); }}>{notice}</Alert>}
        {actions.map(action => {
          const { label, icon: Icon } = getAccountAction(action);
          return <Button key={action} startIcon={<Icon />} onClick={() => { setTarget({ action, user }); }}>{label}</Button>;
        })}
      </Stack>} />}
    {target && <UserAccountActionDialog target={target} onClose={() => { setTarget(null); }} onSuccess={message => {
      setTarget(null);
      setNotice(message);
    }} />}
  </ResourceRecordPage>;
}
