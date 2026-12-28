"use client";
import type { FieldSuccessFeedback } from "@/interfaces/component-props.interface";
import { FormActions } from "@/components/forms/FormActions";
import { type FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { registerSchema } from "@/schema/auth.schema";
import { useGravatarLookup } from "@/features/account/gravatar";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { Alert, Button, Typography } from "@mui/material";
import { PersonOutlined as UserRound, MailOutlined as Mail, LockOutlined, AccountCircleOutlined } from "@mui/icons-material";
import { TextField, PasswordField } from "@/components/inputs";
import { usersApi, editUserInputSchema, createUserInputSchema, type AdminUser, type AdminUserInput, type UserMode } from "./api";
import { useAsyncFieldRule } from "@/lib/hooks/useFieldValidation";
import hybridResolver from "@/lib/validations/hybridResolver";
import { Form } from "../social/styles";
import { UserRoleAssignmentForm, useUserRoleAssignment } from "./UserRoleAssignmentForm";
import { UserAvatarFields, type UserAvatarDraft } from "./UserAvatarFields";
import { saveCurrentAvatar } from "@/features/account/AvatarSettings";
import { useGetIdentity } from "@refinedev/core";

function useUserIdentityForm(mode: UserMode, record?: AdminUser) {
  const { validate: emailValidate, invalidate: invalidateEmail, successFeedback: emailFeedback } = useAsyncFieldRule("email");
  const { validate: usernameValidate, invalidate: invalidateUsername, successFeedback: usernameFeedback } = useAsyncFieldRule("username");
  const asyncMap = useMemo(() => mode === "delete" ? {} : ({
    email: (value: string) => mode === "edit" && value.toLowerCase() === record?.email.toLowerCase() ? Promise.resolve(true) : emailValidate(value),
    username: (value: string) => mode === "edit" && value.toLowerCase() === (record?.displayUsername ?? record?.username)?.toLowerCase() ? Promise.resolve(true) : usernameValidate(value),
  }), [mode, record?.email, record?.username, record?.displayUsername, emailValidate, usernameValidate]);
  const form = useForm({
    values: { name: record?.name ?? "", username: record?.displayUsername ?? record?.username ?? "", email: record?.email ?? "", password: "" },
    resetOptions: { keepDirtyValues: true },
    resolver: hybridResolver(mode === "create" ? createUserInputSchema : editUserInputSchema(record), asyncMap),
    mode: "onChange",
  });
  return { form, invalidateEmail, invalidateUsername, emailFeedback, usernameFeedback };
}

function submitLabel(mode: UserMode) {
  if (mode === "create") return "Create user";
  return mode === "edit" ? "Save changes" : "Delete user";
}

function UserIdentityFields({ creating, disabled, emailFeedback, usernameFeedback }: { creating: boolean; disabled: boolean; emailFeedback?: FieldSuccessFeedback; usernameFeedback?: FieldSuccessFeedback }) {
  return <>
    <TextField name="name" label="Name" required fullWidth iconStart={<UserRound fontSize="small" />} disabled={disabled} />
    <TextField name="username" successFeedback={usernameFeedback} label="Username" required={creating} fullWidth autoComplete="off" iconStart={<AccountCircleOutlined fontSize="small" />} disabled={disabled} />
    <TextField name="email" successFeedback={emailFeedback} label="Email" type="email" required fullWidth iconStart={<Mail fontSize="small" />} disabled={disabled} />
  </>;
}

type UserFormProps = { mode: UserMode; record?: AdminUser; actorId?: string | number; onCancel: () => void; onSuccess: () => void; onPendingChange?: (pending: boolean) => void };

function useUserAvatarDraft(mode: UserMode, record: AdminUser | undefined, actorId: string | number | undefined, onSaved: () => void) {
  const [avatar, setAvatar] = useState<UserAvatarDraft>({});
  const [savedAvatar, setSavedAvatar] = useState<string>();
  const activeUpload = useRef<Promise<boolean> | null>(null);
  const activeUploadController = useRef<AbortController | null>(null);
  const client = useQueryClient();
  const { refetch: refreshIdentity } = useGetIdentity({ queryOptions: { enabled: false } });
  const link = avatar.url?.trim();
  const canEditAvatar = mode === "edit" && record?.emailVerified === true && actorId != null && String(record.id) === String(actorId);
  const sourceUrl = avatar.generatedUrl ?? link;
  const avatarUpload = useMutation({
    networkMode: "always",
    mutationFn: async () => {
      if (typeof AbortController === "undefined") throw new Error("Avatar upload requires a browser that supports request cancellation.");
      const controller = new AbortController();
      activeUploadController.current = controller;
      const timeout = setTimeout(() => { controller.abort(); }, 30_000);
      try {
        return await saveCurrentAvatar(avatar.file, sourceUrl, controller.signal, String(actorId));
      } catch (error) {
        if (controller.signal.aborted) throw new Error("Avatar saving timed out. The upload may have completed. Reload and check your avatar before retrying.");
        throw error;
      } finally {
        clearTimeout(timeout);
        if (activeUploadController.current === controller) activeUploadController.current = null;
      }
    },
    onSuccess: image => {
      setSavedAvatar(image);
      setAvatar({});
      onSaved();
    },
    onSettled: () => {
      refreshIdentity({ throwOnError: false }).catch(console.error);
      client.invalidateQueries({ queryKey: ["admin-users"] }).catch(console.error);
    },
  });
  useEffect(() => () => {
    activeUploadController.current?.abort();
    activeUploadController.current = null;
  }, []);
  function startAvatarUpload() {
    if (!activeUpload.current) {
      activeUpload.current = avatarUpload.mutateAsync().then(() => true, () => false).finally(() => {
        activeUpload.current = null;
      });
    }
    return activeUpload.current;
  }
  function changeAvatar(draft: UserAvatarDraft) {
    if (avatarUpload.isError) avatarUpload.reset();
    setAvatar(draft);
  }
  return { avatar, setAvatar: changeAvatar, savedAvatar, link, canEditAvatar, avatarUpload, activeUpload, startAvatarUpload,
    saveAvatar: canEditAvatar && !avatar.error && Boolean(avatar.file || sourceUrl) };
}

function useSaveUser(mode: UserMode, identity: AdminUser | undefined, created: AdminUser | undefined, setCreated: (user: AdminUser) => void, avatar: UserAvatarDraft, link: string | undefined, gravatar: ReturnType<typeof useGravatarLookup>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (values: AdminUserInput) => {
      const avatarUrl = (avatar.generatedUrl ?? link) || (gravatar?.email === values.email.trim().toLowerCase() ? gravatar.url : undefined);
      const user = created ?? await (mode === "create" && avatarUrl
        ? usersApi.save(mode, values, identity, avatarUrl)
        : usersApi.save(mode, values, identity));
      if (mode === "create" && avatar.file) {
        setCreated(user);
        await client.invalidateQueries({ queryKey: ["admin-users"] });
        await usersApi.uploadInitialAvatar(user.id, avatar.file);
      }
      return user;
    },
  });
}

async function validateIdentitySubmission(editor: ReturnType<typeof useUserIdentityForm>, values: AdminUserInput, validate: boolean, setSaveInterrupted: (value: boolean) => void) {
  const { form, invalidateEmail, invalidateUsername } = editor;
  if (validate) {
    invalidateEmail(); invalidateUsername();
    if (!await form.trigger()) return false;
  }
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
    return false;
  }
  return true;
}

function getSubmissionControls({ mode, created, saving, pending, isValidating, isValid, saveIdentity, canSaveChanges, blocksAvatarSubmission, hasAvatarFile, savedWithAvatarError, roleChanged }: {
  mode: UserMode;
  created?: AdminUser;
  saving: boolean;
  pending: boolean;
  isValidating: boolean;
  isValid: boolean;
  saveIdentity: boolean;
  canSaveChanges: boolean;
  blocksAvatarSubmission: boolean;
  hasAvatarFile: boolean;
  savedWithAvatarError: boolean;
  roleChanged: boolean;
}) {
  const identityDisabled = saving || Boolean(created);
  const label = saving ? "Saving…" : isValidating ? "Checking…" : created ? "Retry avatar upload" : submitLabel(mode);
  const invalidIdentity = saveIdentity && mode !== "delete" && !isValid;
  const submitDisabled = pending || blocksAvatarSubmission || (created ? !hasAvatarFile : invalidIdentity || !canSaveChanges);
  const continueWithoutAvatar = savedWithAvatarError && !saveIdentity && !roleChanged;
  return { saving, identityDisabled, label, submitDisabled, continueWithoutAvatar };
}

function canUseGravatar(avatar: UserAvatarDraft) {
  return !avatar.file && !avatar.generatedUrl && !avatar.url?.trim() && !avatar.error;
}

function useUserFormSubmission({ mode, record, actorId, onCancel, onSuccess }: UserFormProps) {
  const [savedIdentity, setSavedIdentity] = useState<{ previous?: AdminUser; saved: AdminUser }>();
  const identity = savedIdentity && savedIdentity.previous === record ? savedIdentity.saved : record;
  const identityForm = useUserIdentityForm(mode, identity);
  const { form, invalidateEmail, invalidateUsername, emailFeedback, usernameFeedback } = identityForm;
  const role = useUserRoleAssignment(mode === "edit" ? record?.id : undefined);
  const [saveInterrupted, setSaveInterrupted] = useState(false);
  const [identitySubmitting, setIdentitySubmitting] = useState(false);
  const [submissionBlocked, setSubmissionBlocked] = useState(false);
  const [savedWithAvatarError, setSavedWithAvatarError] = useState(false);
  const { avatar, setAvatar, savedAvatar, link, canEditAvatar, avatarUpload, activeUpload, startAvatarUpload, saveAvatar } = useUserAvatarDraft(mode, record, actorId, () => { setSavedWithAvatarError(false); });
  const [created, setCreated] = useState<AdminUser>();
  const inFlight = useRef(false);
  const client = useQueryClient();
  const email = useWatch({ control: form.control, name: "email" });
  const [lookupEmail, setLookupEmail] = useState("");
  const [lookupAttempt, setLookupAttempt] = useState(0);
  const canLookup = mode === "create" && !created && canUseGravatar(avatar);
  const gravatar = useGravatarLookup(canLookup && email === lookupEmail ? email : undefined, lookupAttempt);
  const requestGravatar = () => { setLookupEmail(email); setLookupAttempt(attempt => attempt + 1); };
  useEffect(() => {
    if (!canLookup || email !== lookupEmail) setLookupEmail("");
  }, [canLookup, email, lookupEmail]);
  const mutation = useSaveUser(mode, identity, created, setCreated, avatar, link, gravatar);
  const { isDirty, isValid, isValidating } = form.formState;
  const saveIdentity = mode !== "edit" || isDirty;
  const canSaveChanges = (saveIdentity || role.changed || (saveAvatar && !avatarUpload.isPending)) && (!role.changed || role.ready);
  const blocksAvatarSubmission = mode === "create" && Boolean(avatar.error);
  const pending = identitySubmitting || (saveIdentity && isValidating);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) {
      setSubmissionBlocked(true);
      return;
    }
    inFlight.current = true;
    setSubmissionBlocked(false);
    setIdentitySubmitting(true);
    setSaveInterrupted(false);
    mutation.reset();
    const existingAvatarResult = activeUpload.current;
    if (!existingAvatarResult) avatarUpload.reset();
    role.save.reset();
    try {
      const values = form.getValues();
      if (blocksAvatarSubmission) return;
      if (created) {
        await mutation.mutateAsync(values);
        await client.invalidateQueries({ queryKey: ["admin-users"] });
        onSuccess();
        return;
      }
      if (!canSaveChanges) return;
      if (!await validateIdentitySubmission(identityForm, values, saveIdentity && mode !== "delete", setSaveInterrupted)) return;
      const invalidAvatar = canEditAvatar && Boolean(avatar.error);
      const avatarResult = existingAvatarResult ?? (saveAvatar ? startAvatarUpload() : undefined);
      if (saveIdentity) {
        const saved = await mutation.mutateAsync(values);
        invalidateEmail(); invalidateUsername();
        if (mode === "edit" && (role.changed || invalidAvatar || avatarResult)) {
          setSavedIdentity({ previous: record, saved });
          form.reset(values);
          client.invalidateQueries({ queryKey: ["admin-users"] }).catch(console.error);
        }
      }
      if (role.changed && role.draft && record) {
        await role.save.mutateAsync({ userId: record.id, ...role.draft });
      }
      await client.invalidateQueries({ queryKey: ["admin-users"] });
      const avatarFailed = invalidAvatar || (await avatarResult) === false;
      if (avatarFailed) {
        setSavedWithAvatarError(previous => previous || saveIdentity || role.changed);
        return;
      }
      onSuccess();
    } catch { /* Independent avatar work may continue while the other fields can be retried. */ } finally {
      inFlight.current = false;
      setIdentitySubmitting(false);
    }
  }
  const controls = getSubmissionControls({
    mode, created, saving: mutation.isPending || role.save.isPending || identitySubmitting,
    pending, isValidating, isValid, saveIdentity, canSaveChanges, blocksAvatarSubmission,
    hasAvatarFile: Boolean(avatar.file), savedWithAvatarError, roleChanged: role.changed,
  });
  return { form, emailFeedback, usernameFeedback, role, submit, cancel: onCancel, pending, requestGravatar, canLookup, lookupPending: Boolean(lookupEmail && !gravatar), lookupError: gravatar?.failed, lookupMiss: Boolean(gravatar && !gravatar.url && !gravatar.failed), lookupDisabled: !registerSchema.shape.email.safeParse(email?.trim()).success, gravatarUrl: gravatar?.url, avatarPending: avatarUpload.isPending, ...controls, created, avatar, setAvatar, canEditAvatar, savedAvatar, savedWithAvatarError, saveInterrupted, submissionBlocked, savedIdentity, error: mutation.error, avatarError: avatarUpload.error };
}

function UserFormStatus({ submission }: { submission: ReturnType<typeof useUserFormSubmission> }) {
  const { saveInterrupted, submissionBlocked, error, avatarPending, pending, avatarError, savedWithAvatarError, savedAvatar, role, avatar, savedIdentity } = submission;
  return <>
    {saveInterrupted && <Alert severity="info">Your changes were not saved because a field changed during validation. Review the form and submit again.</Alert>}
    {submissionBlocked && <Alert severity="info">Another save is in progress. Try again when it finishes.</Alert>}
    {error && <Alert severity="error">{error.message}</Alert>}
    {avatarPending && !pending && <Alert severity="info">The avatar upload is continuing. You can retry the other changes.</Alert>}
    {avatarError && <Alert severity="error">{avatarError.message}</Alert>}
    {savedWithAvatarError && <Alert severity="info">Your other changes were saved.</Alert>}
    {savedAvatar && !avatarError && !avatarPending && (error || role.save.error) && <Alert severity="info">The avatar was saved. Retry to save the remaining changes.</Alert>}
    {avatar.error && avatar.url === undefined && <Alert severity="error">{avatar.error}</Alert>}
    {savedIdentity && role.save.error && <Alert severity="info">User details were saved. The application role was not saved.</Alert>}
  </>;
}

function UserFormFields({ mode, record, submission }: {
  mode: UserFormProps["mode"];
  record: UserFormProps["record"];
  submission: ReturnType<typeof useUserFormSubmission>;
}) {
  const { emailFeedback, usernameFeedback, identityDisabled, created, saving, avatar, pending, gravatarUrl, setAvatar } = submission;
  return (
    mode === "delete" ? <><Typography>Delete user <strong>{record?.name}</strong> ({record?.email})?</Typography><Alert severity="warning">This permanently removes the account. This cannot be undone.</Alert></> : <>
      <UserIdentityFields emailFeedback={emailFeedback} usernameFeedback={usernameFeedback} creating={mode === "create"} disabled={identityDisabled} />
      {mode === "create" && !created && <PasswordField
        name="password"
        label="Temporary password"
        iconStart={<LockOutlined fontSize="small" />}
        required
        fullWidth
        autoComplete="new-password"
        helperText="At least 8 characters. Share securely with the account owner."
        disabled={saving}
      />}
      {submission.canLookup && <Button type="button" disabled={pending || submission.lookupDisabled || submission.lookupPending} onClick={submission.requestGravatar}>
        {submission.lookupPending ? "Checking Gravatar…" : "Check Gravatar for this email"}
      </Button>}
      {submission.lookupError && <Alert severity="warning" role="status">Could not check Gravatar. Try again.</Alert>}
      {submission.lookupMiss && <Alert severity="info" role="status">No Gravatar available for this email.</Alert>}
      {mode === "create" && <UserAvatarFields draft={avatar} pending={pending} created={Boolean(created)} gravatarUrl={gravatarUrl} onChange={setAvatar} />}
    </>
  );
}

export function UserForm(props: UserFormProps) {
  const { mode, record, onSuccess, onPendingChange } = props;
  const submission = useUserFormSubmission(props);
  const { form, role, submit, cancel, continueWithoutAvatar, pending, avatarPending, submitDisabled, label, created, avatar, setAvatar, canEditAvatar, savedAvatar } = submission;
  useEffect(() => { onPendingChange?.(pending || avatarPending); }, [pending, avatarPending, onPendingChange]);
  const editor = <Form noValidate aria-busy={pending} onSubmit={event => { submit(event).catch(console.error); }}>
    {canEditAvatar && <UserAvatarFields draft={avatar} pending={pending || avatarPending} created={false}
      currentImage={savedAvatar ?? record?.image} editing onChange={setAvatar} />}
    <UserFormFields mode={mode} record={record} submission={submission} />
    <UserFormStatus submission={submission} />
    {mode === "edit" && <UserRoleAssignmentForm editor={role} pending={pending} />}
    <FormActions>
      <Button type="button" disabled={pending || avatarPending} onClick={created || continueWithoutAvatar ? onSuccess : cancel}>{created || continueWithoutAvatar ? "Continue without avatar" : "Cancel"}</Button>
      <Button type="submit" variant="contained" color={mode === "delete" ? "error" : "primary"}
        disabled={submitDisabled}>
        {label}
      </Button>
    </FormActions>
  </Form>;
  return <FormProvider {...form}>{editor}</FormProvider>;
}
