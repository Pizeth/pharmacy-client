"use client";

import type { FieldSuccessFeedback } from "@/interfaces/component-props.interface";
import { useId, useState } from "react";
import { AvatarInput } from "@/features/account/AvatarInput";
import { useRegistrationAvatar } from "../hooks/useRegistrationAvatar";
import { useFormContext, useWatch } from "react-hook-form";
import { Avatar, Button, DialogActions, IconButton, Stack, Tooltip } from "@mui/material";
import { styled, type Theme } from "@mui/material/styles";
import { resolvePalette } from "@/theme/resolvePalette";
import { AccountCircleOutlined, CameraAltOutlined, Password, Email, Person } from "@mui/icons-material";
import TextField from "@/components/inputs/textfield";
import PasswordField from "@/components/inputs/passwordfield";
import FullName from "@/components/icons/fullName";
import { FormDialog } from "@/components/forms/FormDialog";
import { PasswordArea } from "../styles/authForm.style";

const ConfirmPasswordField = () => {
  const { control } = useFormContext();
  const passwordValue: string = useWatch({ control, name: "password" }) ?? "";
  return (<PasswordField name="confirmPassword" label="Confirm Password" iconStart={<Password />} required matchPassword={passwordValue} />);
};
const AvatarSection = styled(Stack, { name: "RazethAuthForm", slot: "AvatarSection" })(({ theme }) => ({
  alignItems: "center",
  paddingTop: theme.spacing(2),
  paddingBottom: theme.spacing(1),
}));
function avatarShadow(palette: Partial<Pick<Theme["palette"], "customShadows">>) {
  return palette.customShadows?.neumorphic;
}

const RegistrationAvatar = styled(Avatar, { name: "RazethAuthForm", slot: "AvatarPreview" })(({ theme }) => {
  // Keep the shared auth fields usable with a plain MUI ThemeProvider as well as the app theme.
  const palette = resolvePalette(theme);
  return {
  width: 96,
  height: 96,
  fontSize: theme.typography.h4.fontSize,
  color: palette.text.secondary,
  backgroundColor: theme.alpha(palette.background.paper, 0.36),
  backdropFilter: "blur(8px)",
  border: `1px solid ${theme.alpha(palette.text.primary, 0.08)}`,
  boxShadow: avatarShadow(palette),
  };
});

const AvatarFrame = styled("div", { name: "RazethAuthForm", slot: "AvatarFrame" })({ position: "relative", width: "fit-content" });
const CameraTarget = styled("span", { name: "RazethAuthForm", slot: "AvatarCameraTarget" })({
  position: "absolute", insetInlineEnd: 0, insetBlockEnd: 0,
  display: "inline-flex",
});
const CameraButton = styled(IconButton, { name: "RazethAuthForm", slot: "AvatarCamera" })(({ theme }) => {
  const palette = resolvePalette(theme);
  return {
  width: 36, height: 36,
  backgroundColor: palette.background.paper,
  boxShadow: avatarShadow(palette),
  border: `1px solid ${palette.divider}`,
  "&:hover": { backgroundColor: palette.background.default },
  };
});
const DraftPreview = styled(RegistrationAvatar, { name: "RazethAuthForm", slot: "AvatarDialogPreview" })({
  alignSelf: "center", width: 136, height: 136,
});

type RegistrationAvatarDraft = ReturnType<typeof useRegistrationAvatar>;
function RegistrationAvatarDialog({ avatar, seed, onClose }: {
  avatar: RegistrationAvatarDraft; seed: string; onClose: () => void;
}) {
  const draft = useRegistrationAvatar(false, avatar);
  const image = draft.error ? undefined : (draft.preview || draft.image) ?? undefined;
  const apply = () => {
    if (draft.error) return;
    if (draft.file) avatar.chooseFile(draft.file);
    else if (draft.generated) avatar.chooseGenerated(draft.generated);
    else avatar.chooseUrl(draft.url);
    onClose();
  };
  return <FormDialog open title="Change avatar" icon={<CameraAltOutlined />} maxWidth="xs" onClose={onClose}>
    <Stack spacing={2} onKeyDown={event => { if (event.key === "Enter" && event.target instanceof HTMLInputElement) event.preventDefault(); }}>
      <DraftPreview src={image} alt="Selected avatar preview" slotProps={{ img: { crossOrigin: draft.generated ? "anonymous" : undefined, referrerPolicy: "no-referrer" } }}><AccountCircleOutlined fontSize="large" /></DraftPreview>
      <AvatarInput seed={seed} url={draft.url} disabled={false} error={Boolean(draft.error)}
        helperText={draft.error || (draft.file ? "Available to save after email verification" : "Choose a JPEG, PNG, or WebP image up to 2 MB.")}
        fileLabel="Registration avatar file" urlLabel="Profile image"
        selectedGeneratedUrl={draft.generated} onUrlChange={draft.chooseUrl} onFileChange={draft.chooseFile}
        onGenerated={(_style, url) => { draft.chooseGenerated(url); }} />
      <DialogActions>
        {(draft.file || draft.image) && <Button type="button" onClick={() => { draft.chooseUrl(""); }}>
          Remove avatar
        </Button>}
        <Button type="button" onClick={onClose}>Cancel</Button>
        <Button type="button" variant="contained" onClick={apply} disabled={Boolean(draft.error)}>Use avatar</Button>
      </DialogActions>
    </Stack>
  </FormDialog>;
}

function RegistrationAvatarPreview({ image, generated }: { image?: string; generated: boolean }) {
  return (
    <RegistrationAvatar src={image} alt="Avatar preview"
      slotProps={{ img: { crossOrigin: generated ? "anonymous" : undefined, referrerPolicy: "no-referrer" } }}>
      <AccountCircleOutlined fontSize="large" />
    </RegistrationAvatar>
  );
}

function RegistrationAvatarButton({ pending, onClick }: { pending: boolean; onClick: () => void }) {
  return (
    <Tooltip title="Change avatar">
      <CameraTarget>
      <CameraButton type="button" aria-label="Change avatar" disabled={pending} onClick={onClick}>
        <CameraAltOutlined fontSize="small" />
      </CameraButton>
      </CameraTarget>
    </Tooltip>
  );
}

function RegistrationAvatarSection({ avatar, pending }: { avatar: RegistrationAvatarDraft; pending: boolean }) {
  const [open, setOpen] = useState(false);
  const seed = useId();
  const image = avatar.error ? undefined : (avatar.preview || avatar.image) ?? undefined;
  return <AvatarSection>
    <AvatarFrame>
      <RegistrationAvatarPreview image={image} generated={Boolean(avatar.generated)} />
      <RegistrationAvatarButton pending={pending} onClick={() => { setOpen(true); }} />
    </AvatarFrame>
    {open && <RegistrationAvatarDialog avatar={avatar} seed={seed} onClose={() => { setOpen(false); }} />}
  </AvatarSection>;
}

export const RegisterFields = ({ emailFeedback, usernameFeedback, avatar, pending }: {
  emailFeedback?: FieldSuccessFeedback;
  usernameFeedback?: FieldSuccessFeedback;
  avatar: RegistrationAvatarDraft;
  pending: boolean;
}) => {
  return <>
  <RegistrationAvatarSection avatar={avatar} pending={pending} />
  <TextField name="name" label="Full Name" required iconStart={<FullName />} fullWidth />
  <TextField name="email" successFeedback={emailFeedback} label="Email Address" type="email" required iconStart={<Email />} fullWidth />
  <TextField name="username" successFeedback={usernameFeedback} label="Username" required iconStart={<Person />} fullWidth />
  <PasswordArea>
    <PasswordField name="password" label="Password" iconStart={<Password />} required strengthMeter />
    <ConfirmPasswordField />
  </PasswordArea>
</>;
};
