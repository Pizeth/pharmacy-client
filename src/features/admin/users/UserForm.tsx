"use client";
import { FormActions } from "@/components/forms/FormActions";
import { ResourceFileUploadButton } from "@/components/forms/ResourceFileUploadButton";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { FormProvider, useForm } from "react-hook-form";
import { Alert, Avatar, Button, MenuItem, Stack, TextField as MuiTextField, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";
import { PersonOutline as UserRound, MailOutline as Mail, LockOutlined, AccountCircleOutlined } from "@mui/icons-material";
import { TextField, PasswordField } from "@/components/inputs";
import { usersApi, userInputSchema, createUserInputSchema, avatarUrlSchema, type AdminUser, type AdminUserInput, type UserMode } from "./api";
import { useAsyncFieldRule } from "@/lib/hooks/useFieldValidation";
import hybridResolver from "@/lib/validations/hybridResolver";
import * as S from "../social/styles";
import { UserRoleAssignmentForm } from "./UserRoleAssignmentForm";

const AvatarPreview = styled(Avatar, { name: "RazethUserAvatarPreview", slot: "Root" })(({ theme }) => ({
  width: "100%",
  height: "auto",
  aspectRatio: "1 / 1",
  border: `1px solid ${(theme.vars ?? theme).palette.divider}`,
  backgroundColor: (theme.vars ?? theme).palette.action.hover,
  color: (theme.vars ?? theme).palette.text.secondary,
}));

const AvatarFields = styled("div", { name: "RazethUserForm", slot: "AvatarFields" })(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "clamp(72px, 25%, 104px) minmax(0, 1fr)",
  gap: theme.spacing(2),
  alignItems: "start",
  '& > *': { minWidth: 0 },
}));

export function UserForm({ mode, record, onCancel, onSuccess, onPendingChange }: { mode: UserMode; record?: AdminUser; onCancel: () => void; onSuccess: () => void; onPendingChange?: (pending: boolean) => void }) {
  const { validate: emailValidate, invalidate: invalidateEmail } = useAsyncFieldRule("email");
  const { validate: usernameValidate, invalidate: invalidateUsername } = useAsyncFieldRule("username");
  const asyncMap = useMemo(() => mode === "delete" ? {} : ({
    email: (value: string) => mode === "edit" && value.toLowerCase() === record?.email.toLowerCase() ? Promise.resolve(true) : emailValidate(value),
    username: (value: string) => mode === "edit" && value.toLowerCase() === record?.username?.toLowerCase() ? Promise.resolve(true) : usernameValidate(value),
  }), [mode, record?.email, record?.username, emailValidate, usernameValidate]);
  const form = useForm({
    defaultValues: { name: record?.name ?? "", username: record?.displayUsername ?? record?.username ?? "", email: record?.email ?? "", password: "" },
    resolver: hybridResolver(mode === "create" ? createUserInputSchema : userInputSchema, asyncMap),
    mode: "onChange",
  });
  const [saveInterrupted, setSaveInterrupted] = useState(false);
  const [avatar, setAvatar] = useState<File>();
  const [filePreviewUrl, setFilePreviewUrl] = useState<string>();
  const [avatarError, setAvatarError] = useState("");
  const [avatarSource, setAvatarSource] = useState<"upload" | "link">("upload");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [created, setCreated] = useState<AdminUser>();
  const [rolePending, setRolePending] = useState(false);
  const inFlight = useRef(false);
  const client = useQueryClient();
  const link = avatarSource === "link" ? avatarUrl.trim() : "";
  const invalidLink = Boolean(link && !avatarUrlSchema.safeParse(link).success);
  const invalidAvatar = avatarSource === "upload" ? Boolean(avatarError) : invalidLink;
  const mutation = useMutation({
    mutationFn: async (values: AdminUserInput) => {
      const user = created ?? await (link
        ? usersApi.save(mode, values, record, link)
        : usersApi.save(mode, values, record));
      if (mode === "create" && avatarSource === "upload" && avatar) {
        setCreated(user);
        await client.invalidateQueries({ queryKey: ["admin-users"] });
        await usersApi.uploadInitialAvatar(user.id, avatar);
      }
    },
    onSuccess: async () => { await client.invalidateQueries({ queryKey: ["admin-users"] }); onSuccess(); },
  });
  const pending = mutation.isPending || form.formState.isValidating || rolePending;
  useEffect(() => { onPendingChange?.(pending); }, [pending, onPendingChange]);
  useEffect(() => {
    return () => { if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl); };
  }, [filePreviewUrl]);
  const previewUrl = avatarSource === "upload" ? filePreviewUrl : invalidLink ? undefined : link || undefined;
  return <><FormProvider {...form}><S.Form noValidate aria-busy={pending} onSubmit={async event => {
    event.preventDefault(); if (inFlight.current) return;
    inFlight.current = true;
    setSaveInterrupted(false);
    try {
      const values = form.getValues();
      if (invalidAvatar) return;
      if (created) {
        await mutation.mutateAsync(values);
        return;
      }
      if (mode !== "delete") { invalidateEmail(); invalidateUsername(); }
      if (mode !== "delete" && !await form.trigger()) return;
      const current = form.getValues();
      const changed = ([
        ["name", values.name !== current.name],
        ["username", values.username !== current.username],
        ["email", values.email !== current.email],
        ["password", values.password !== current.password],
      ] as const).find(([, differs]) => differs)?.[0];
      if (changed) {
        setSaveInterrupted(true);
        form.setFocus(changed);
        await form.trigger();
        return;
      }
      await mutation.mutateAsync(values);
      invalidateEmail(); invalidateUsername();
    } catch { /* Keep the form open and present the API error. */ } finally { inFlight.current = false; }
  }}>
    {mode === "delete" ? <><Typography>Delete user <strong>{record?.name}</strong> ({record?.email})?</Typography><Alert severity="warning">This permanently removes the account. This cannot be undone.</Alert></> : <>
      <TextField name="name" label="Name" required fullWidth iconStart={<UserRound fontSize="small" />} disabled={mutation.isPending || Boolean(created)} />
      <TextField name="username" label="Username" required={mode === "create"} fullWidth autoComplete="off" iconStart={<AccountCircleOutlined fontSize="small" />} disabled={mutation.isPending || Boolean(created)} />
      <TextField name="email" label="Email" type="email" required fullWidth iconStart={<Mail fontSize="small" />} disabled={mutation.isPending || Boolean(created)} />
      {mode === "create" && !created && <PasswordField name="password" label="Temporary password" iconStart={<LockOutlined fontSize="small" />} required fullWidth autoComplete="new-password" helperText="At least 8 characters. Share securely with the account owner." disabled={mutation.isPending} />}
      {mode === "create" && <AvatarFields>
        <Stack spacing={0.5}>
          <AvatarPreview variant="rounded" src={previewUrl} alt="Avatar preview"
            slotProps={{ img: { referrerPolicy: "no-referrer" } }}>
            <AccountCircleOutlined />
          </AvatarPreview>
          <Typography variant="caption">Avatar preview</Typography>
        </Stack>
        <Stack spacing={1.5}>
        <MuiTextField select size="small" label="Avatar source (optional)" value={avatarSource} disabled={pending || Boolean(created)}
          onChange={event => {
            setAvatarSource(event.target.value === "link" ? "link" : "upload");
            setAvatar(undefined);
            setFilePreviewUrl(undefined);
            setAvatarError("");
            setAvatarUrl("");
          }}>
          <MenuItem value="upload">Upload file</MenuItem>
          <MenuItem value="link">Image URL</MenuItem>
        </MuiTextField>
        {avatarSource === "upload" ? <Stack spacing={0.5}>
          <ResourceFileUploadButton aria-label="Avatar file (optional)" accept="image/jpeg,image/png,image/webp" disabled={pending} onChange={event => {
            const file = event.currentTarget.files?.[0];
            const valid = !file || (["image/jpeg", "image/png", "image/webp"].includes(file.type) && file.size > 0 && file.size <= 2 * 1024 * 1024);
            setAvatar(valid ? file : undefined);
            setFilePreviewUrl(valid && file ? URL.createObjectURL(file) : undefined);
            setAvatarError(valid ? "" : "Choose a JPEG, PNG, or WebP image up to 2 MB.");
          }} />
          <Typography variant="caption" noWrap title={avatar?.name}>{avatar?.name ?? "No file selected"} · Maximum 2 MB</Typography>
        </Stack> : <MuiTextField size="small" label="Image URL" type="url" value={avatarUrl} disabled={pending}
          error={invalidLink} helperText={invalidLink ? "Enter a valid HTTPS image URL without credentials." : "Leave blank to use the generated avatar."}
          onChange={event => setAvatarUrl(event.target.value)} />}
        </Stack>
      </AvatarFields>}
    </>}
    {saveInterrupted && <Alert severity="info">Your changes were not saved because a field changed during validation. Review the form and submit again.</Alert>}
    {mutation.error && <Alert severity="error">{mutation.error.message}</Alert>}
    {avatarError && <Alert severity="error">{avatarError}</Alert>}
    <FormActions>
      <Button disabled={pending} onClick={created ? onSuccess : onCancel}>{created ? "Continue without avatar" : "Cancel"}</Button>
      <Button type="submit" variant="contained" color={mode === "delete" ? "error" : "primary"}
        disabled={pending || invalidAvatar || (created ? !avatar : mode !== "delete" && !form.formState.isValid)}>
        {mutation.isPending ? "Saving…" : form.formState.isValidating ? "Checking…" : created ? "Retry avatar upload" : mode === "create" ? "Create user" : mode === "edit" ? "Save user" : "Delete user"}
      </Button>
    </FormActions>
  </S.Form></FormProvider>
    {mode === "edit" && record && <UserRoleAssignmentForm key={record.id} userId={record.id} onPendingChange={setRolePending} />}
  </>;
}
