"use client";

import { useEffect, useState } from "react";
import { AccountCircleOutlined } from "@mui/icons-material";
import { Avatar, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";
import { ResourceFileUploadButton } from "@/components/forms/ResourceFileUploadButton";
import { resourceFormPalette } from "@/theme/resourceFormGlass";
import { avatarUrlSchema } from "./api";

export interface UserAvatarDraft {
  file?: File;
  url?: string;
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

export function UserAvatarFields({ draft, pending, created, onChange }: {
  draft: UserAvatarDraft;
  pending: boolean;
  created: boolean;
  onChange: (draft: UserAvatarDraft) => void;
}) {
  const [source, setSource] = useState("upload");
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
    onChange(trimmed && !avatarUrlSchema.safeParse(trimmed).success ? { url, error: urlError } : { url });
  }

  const image = source === "upload" ? preview : draft.url?.trim();
  return <Fields>
    <Stack spacing={0.5}>
      <Preview variant="rounded" src={draft.error ? undefined : image} alt="Avatar preview"
        slotProps={{ img: { referrerPolicy: "no-referrer" } }}>
        <AccountCircleOutlined />
      </Preview>
      <Typography variant="caption">Avatar preview</Typography>
    </Stack>
    <Stack spacing={1.5}>
      <TextField select size="small" label="Avatar source (optional)" value={source} disabled={pending || created}
        onChange={event => {
          setSource(event.target.value);
          setPreview("");
          onChange({});
        }}>
        <MenuItem value="upload">Upload file</MenuItem>
        <MenuItem value="link">Image URL</MenuItem>
      </TextField>
      {source === "upload" ? <Stack spacing={0.5}>
        <ResourceFileUploadButton aria-label="Avatar file (optional)" accept={imageTypes.join(",")} disabled={pending}
          onChange={event => { selectFile(event.currentTarget.files?.[0]); }} />
        <Typography variant="caption" noWrap title={draft.file?.name}>{draft.file?.name ?? "No file selected"} · Maximum 2 MB</Typography>
      </Stack> : <TextField size="small" label="Image URL" type="url" value={draft.url ?? ""} disabled={pending}
        error={Boolean(draft.error)} helperText={draft.error ?? "Leave blank to use the generated avatar."}
        onChange={event => { updateUrl(event.target.value); }} />}
    </Stack>
  </Fields>;
}
