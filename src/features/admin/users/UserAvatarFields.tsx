"use client";

import { useEffect, useId, useState } from "react";
import { AccountCircleOutlined } from "@mui/icons-material";
import { Avatar, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";
import { AvatarInput } from "@/features/account/AvatarInput";
import { resourceFormPalette } from "@/theme/resourceFormGlass";
import { avatarUrlSchema } from "./api";

export interface UserAvatarDraft {
  file?: File;
  url?: string;
  generatedUrl?: string;
  error?: string;
}

const imageTypes = ["image/jpeg", "image/png", "image/webp"];
const fileError = "Choose a JPEG, PNG, or WebP image up to 2 MB.";
const urlError = "Enter a valid HTTPS image URL without credentials.";

const Preview = styled(Avatar, { name: "RazethUserAvatarPreview", slot: "Root" })(({ theme }) => {
  const palette = resourceFormPalette(theme);
  return {
    width: "100%",
    height: "auto",
    aspectRatio: "1 / 1",
    border: `1px solid ${palette.divider}`,
    backgroundColor: palette.action.hover,
    color: palette.text.secondary,
  };
});

const Fields = styled("div", { name: "RazethUserForm", slot: "AvatarFields" })(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "clamp(72px, 25%, 104px) minmax(0, 1fr)",
  gap: theme.spacing(2),
  alignItems: "start",
  "& > *": { minWidth: 0 },
}));

export function UserAvatarFields({ draft, pending, created, currentImage, gravatarUrl, editing = false, onChange }: {
  draft: UserAvatarDraft;
  pending: boolean;
  created: boolean;
  currentImage?: string | null;
  gravatarUrl?: string;
  editing?: boolean;
  onChange: (draft: UserAvatarDraft) => void;
}) {
  const seed = useId();
  const [preview, setPreview] = useState("");
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  function selectFile(file?: File) {
    if (file && (!imageTypes.includes(file.type) || file.size < 1 || file.size > 2 * 1024 * 1024)) {
      onChange({ error: fileError });
      setPreview("");
      return;
    }
    onChange({ file });
    setPreview(file ? URL.createObjectURL(file) : "");
  }

  function updateUrl(url: string) {
    const trimmed = url.trim();
    setPreview("");
    onChange(trimmed && !avatarUrlSchema.safeParse(trimmed).success ? { url, error: urlError } : { url });
  }

  const image = (draft.file && preview) || draft.generatedUrl || draft.url?.trim() || gravatarUrl || currentImage;
  const showingGravatar = Boolean(gravatarUrl && image === gravatarUrl && !draft.error);
  return <Fields>
    <Stack spacing={0.5}>
      <Preview variant="rounded" src={draft.error ? undefined : image ?? undefined} alt="Avatar preview"
        slotProps={{ img: { referrerPolicy: "no-referrer", crossOrigin: showingGravatar || (editing && (draft.url?.trim() || draft.generatedUrl)) ? "anonymous" : undefined } }}>
        <AccountCircleOutlined />
      </Preview>
      <Typography variant="caption">Avatar preview</Typography>
    </Stack>
    <AvatarInput seed={seed} url={draft.url ?? ""} disabled={pending} disableUrl={created}
      urlLabel={editing ? "Profile image" : "Image URL"} fileLabel={editing ? "Profile image file" : "Avatar file (optional)"}
      selectedGeneratedUrl={draft.generatedUrl}
      error={Boolean(draft.error && draft.url !== undefined)}
      helperText={draft.error ?? draft.file?.name ?? (showingGravatar ? "Gravatar" : editing ? "Choose a JPEG, PNG, or WebP image up to 2 MB." : "Optional. Leave blank to use the generated avatar.")}
      onUrlChange={updateUrl} onFileChange={selectFile}
      onGenerated={(_style, url) => {
        if (editing) {
          setPreview("");
          onChange({ generatedUrl: url });
        }
        else updateUrl(url);
      }} />
  </Fields>;
}
