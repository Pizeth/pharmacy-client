"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button, Tooltip } from "@mui/material";
import CameraAltOutlined from "@mui/icons-material/CameraAltOutlined";
import { AvatarSettings } from "@/features/account/AvatarSettings";
import { FormDialog } from "@/components/forms/FormDialog";
import { ProfileAvatarAction } from "./styles";
import type { AdminUser } from "./api";

export function OwnAvatarAction({ user, compact = false }: {
  readonly user: Pick<AdminUser, "id" | "name" | "image">;
  readonly compact?: boolean;
}) {
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const icon = <CameraAltOutlined fontSize="small" />;
  const show = () => { setPending(false); setOpen(true); };
  return <>
    {compact ? <Tooltip title="Change avatar"><ProfileAvatarAction aria-label="Change avatar" onClick={show}>{icon}</ProfileAvatarAction></Tooltip>
      : <Button variant="outlined" startIcon={icon} onClick={show}>Change avatar</Button>}
    {open && <FormDialog open title="Change avatar" icon={icon} maxWidth="xs" pending={pending} onClose={() => { setPending(false); setOpen(false); }}>
      <AvatarSettings user={user} onCancel={() => { setOpen(false); }} onPendingChange={setPending} onSaved={image => {
        client.setQueriesData<AdminUser>({ queryKey: ["admin-users", "detail", user.id] }, current =>
          current ? { ...current, image } : current);
        client.invalidateQueries({ queryKey: ["admin-users"] }).catch(console.error);
        setPending(false);
        setOpen(false);
      }} />
    </FormDialog>}
  </>;
}
