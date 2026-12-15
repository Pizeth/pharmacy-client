"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Alert, Avatar, Button, DialogActions, Divider, IconButton, InputAdornment, Stack, TextField, Tooltip, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";
import CloudUploadOutlined from "@mui/icons-material/CloudUploadOutlined";
import PublicOutlined from "@mui/icons-material/PublicOutlined";
import RefreshOutlined from "@mui/icons-material/RefreshOutlined";
import SearchOutlined from "@mui/icons-material/SearchOutlined";
import { useGetIdentity } from "@refinedev/core";
import { RecordCard } from "@/components/Tables/ResourceRecordPage";
import { getGeneratedAvatarUrl } from "@/lib/auth/generatedAvatar";
import { API_URL, TOKEN_KEY } from "@/types/constants";

const maxAvatarBytes = 2 * 1024 * 1024;
const allowedImageTypes = ["image/jpeg", "image/png", "image/webp"];
const imageGuidance = "Choose a JPEG, PNG, or WebP image up to 2 MB.";
const isValidAvatar = (file: File) => allowedImageTypes.includes(file.type) && file.size > 0 && file.size <= maxAvatarBytes;
const avatarStyles = ["adventurer", "bottts", "personas", "pixel-art"] as const;
type AvatarStyle = typeof avatarStyles[number];

function parseImageUrl(value: string) {
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

async function fetchAvatar(url: string, signal: AbortSignal) {
  const response = await window.fetch(url, { credentials: "omit", redirect: "error", referrerPolicy: "no-referrer", signal });
  const type = response.headers.get("content-type")?.split(";")[0] ?? "";
  if (!response.ok || !response.body || !allowedImageTypes.includes(type)) throw new Error(imageGuidance);

  const reader = response.body.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maxAvatarBytes) {
        await reader.cancel();
        throw new Error(imageGuidance);
      }
      chunks.push(new Uint8Array(value));
    }
  } finally {
    reader.releaseLock();
  }
  return new File(chunks, "avatar", { type });
}

function generatedAvatar(style: AvatarStyle, seed: string) {
  const url = new URL(`/images/${style}/png`, API_URL);
  url.searchParams.set("seed", seed);
  url.searchParams.set("size", "256");
  return url.href;
}

const AvatarPreview = styled(Avatar, { name: "RazethAvatarSettings", slot: "Preview" })(({ theme }) => ({
  alignSelf: "center",
  width: 136,
  height: 136,
  fontSize: theme.typography.h3.fontSize,
  border: `1px solid ${(theme.vars ?? theme).palette.divider}`,
  [theme.breakpoints.down("sm")]: { width: 112, height: 112 },
}));
const OptionRow = styled(Stack, { name: "RazethAvatarSettings", slot: "OptionRow" })({
  flexWrap: "wrap",
});

function GitHubAvatarPicker({ imageUrl, pending, onSelect }: { imageUrl: string | null; pending: boolean; onSelect: (url: string) => void }) {
  const [githubUsername, setGithubUsername] = useState("");
  const [webAvatar, setWebAvatar] = useState<string | null>(null);
  const [webError, setWebError] = useState("");
  const [searching, setSearching] = useState(false);
  const githubHandle = githubUsername.trim();
  const validGitHubHandle = /^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(githubHandle);

  const canSearch = validGitHubHandle && !pending && !searching;

  async function findGitHubAvatar() {
    setSearching(true);
    setWebError("");
    setWebAvatar(null);
    try {
      const response = await fetch(`https://api.github.com/users/${githubHandle}`, {
        credentials: "omit",
        redirect: "error",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(10000),
      });
      if (response.status === 404) {
        setWebError("GitHub profile not found. Check the username and try again.");
        return;
      }
      if (!response.ok) throw new Error();
      const profile: { avatar_url?: unknown } = await response.json();
      const avatar = typeof profile.avatar_url === "string" ? parseImageUrl(profile.avatar_url) : undefined;
      if (!avatar || new URL(avatar).origin !== "https://avatars.githubusercontent.com") throw new Error();
      setWebAvatar(avatar);
    } catch {
      setWebError("Could not load the GitHub avatar. Try again or paste a direct image URL.");
    } finally {
      setSearching(false);
    }
  }

  return <>
              <TextField size="small" label="GitHub username" value={githubUsername} disabled={pending || searching}
                onChange={event => {
                  setGithubUsername(event.target.value);
                  setWebAvatar(null);
                  setWebError("");
                }}
                onKeyDown={event => {
                  if (event.key !== "Enter") return;
                  event.preventDefault();
                  if (canSearch) findGitHubAvatar().catch(() => setWebError("Could not load the GitHub avatar."));
                }}
                slotProps={{ input: { endAdornment: <InputAdornment position="end">
                  <Tooltip title="Find GitHub avatar">
                    <span><IconButton type="button" aria-label="Find GitHub avatar" disabled={!canSearch}
                      onClick={() => { findGitHubAvatar().catch(() => setWebError("Could not load the GitHub avatar.")); }}><SearchOutlined /></IconButton></span>
                  </Tooltip>
                </InputAdornment> } }} />
              {searching && <Typography variant="body2" role="status">Looking up GitHub avatar…</Typography>}
              {webError && <Alert severity="warning">{webError}</Alert>}
              {webAvatar && <OptionRow direction="row">
                <Button type="button" variant={imageUrl === webAvatar ? "contained" : "outlined"} disabled={pending}
                  aria-pressed={imageUrl === webAvatar} startIcon={<Avatar src={webAvatar} alt="" />}
                  onClick={() => { onSelect(webAvatar); }}>Use GitHub avatar</Button>
              </OptionRow>}
  </>;
}

export function AvatarSettings({ user, afterSignup = false, onSaved, onPendingChange, onCancel }: {
  readonly user: { id: string | number; name: string; image?: string | null };
  readonly afterSignup?: boolean;
  readonly onSaved?: (image: string) => void;
  readonly onPendingChange?: (pending: boolean) => void;
  readonly onCancel?: () => void;
}) {
  const { refetch: refreshIdentity } = useGetIdentity({ queryOptions: { enabled: false } });
  const [image, setImage] = useState(user.image);
  const [changing, setChanging] = useState(Boolean(onSaved));
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);
  const [pending, setPending] = useState(false);
  const submitting = useRef(false);
  const picker = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [showWeb, setShowWeb] = useState(false);
  const [batch, setBatch] = useState(0);
  const [generated, setGenerated] = useState<{ style: AvatarStyle; url: string } | null>(null);
  const [urlInput, setUrlInput] = useState("");
  const imageUrl = parseImageUrl(urlInput);

  useEffect(() => {
    const url = file ? URL.createObjectURL(file) : null;
    setPreview(url);
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [file]);

  async function saveAvatar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setPending(true);
    onPendingChange?.(true);
    setMessage(null);
    const signal = AbortSignal.timeout(30_000);
    try {
      let avatar = file;
      const sourceUrl = generated?.url ?? imageUrl;
      if (sourceUrl) {
        try {
          avatar = await fetchAvatar(sourceUrl, signal);
        } catch (error) {
          if (!(error instanceof TypeError)) throw error;
          throw new Error("Could not download this image. Use a direct link that allows browser access, or upload the file.");
        }
      }
      if (!avatar || !isValidAvatar(avatar)) throw new Error(imageGuidance);
      const form = new FormData();
      form.append("avatar", avatar);
      const token = sessionStorage.getItem(TOKEN_KEY);
      const response = await fetch(new URL("/api/account/settings/avatar", API_URL), {
        method: "PATCH",
        redirect: "error",
        credentials: "include",
        signal,
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: form,
      });
      if (!response.ok) throw new Error("Could not save your avatar. Try again or choose another image.");
      const body: { data?: { image?: unknown } } = await response.json();
      const uploadedImage = body.data?.image;
      if (typeof uploadedImage !== "string") throw new Error("The upload response was incomplete. Reload the page to check your avatar.");
      setImage(uploadedImage);
      setFile(null);
      setGenerated(null);
      setUrlInput("");
      setShowWeb(false);
      setChanging(false);
      setMessage({ error: false, text: "Avatar saved." });
      onSaved?.(uploadedImage);
    } catch (error) {
      const text = signal.aborted
        ? "Saving the avatar took too long. Try again."
        : error instanceof Error ? error.message : "Could not upload your avatar.";
      setMessage({ error: true, text });
      return;
    } finally {
      submitting.current = false;
      setPending(false);
      onPendingChange?.(false);
    }
    refreshIdentity({ throwOnError: false }).catch(() => undefined);
  }

  const content = (
      <Stack spacing={2}>
        <AvatarPreview src={generated?.url || imageUrl || preview || image || getGeneratedAvatarUrl(String(user.id))}
          slotProps={{ img: { referrerPolicy: "no-referrer" } }} alt="Avatar preview">{user.name.slice(0, 1)}</AvatarPreview>
        {message && <Alert severity={message.error ? "error" : "success"}>{message.text}</Alert>}
        {image && !changing && <Button onClick={() => { setMessage(null); setChanging(true); }}>Change avatar</Button>}
        {(!image || changing) && (
          <Stack component="form" spacing={2} onSubmit={event => { saveAvatar(event).catch(() => undefined); }}>
            <TextField label="Profile image" type="url" value={urlInput} disabled={pending}
              placeholder="Enter an image URL or choose an image"
              error={Boolean(urlInput && !imageUrl)}
              helperText={urlInput && !imageUrl ? "Enter a direct HTTPS image URL." : file?.name ?? (generated ? `Selected: ${generated.style}` : imageGuidance)}
              slotProps={{ input: { endAdornment: <InputAdornment position="end">
                <Tooltip title="Find from web">
                  <IconButton type="button" aria-label="Find from web" aria-expanded={showWeb} disabled={pending}
                    onClick={() => { setShowWeb(current => !current); }}><PublicOutlined /></IconButton>
                </Tooltip>
                <Tooltip title="Upload image">
                  <IconButton type="button" aria-label="Upload image" disabled={pending}
                    onClick={() => { picker.current?.click(); }}><CloudUploadOutlined /></IconButton>
                </Tooltip>
              </InputAdornment> } }}
              onChange={event => {
                setUrlInput(event.target.value);
                setFile(null);
                setGenerated(null);
                setMessage(null);
              }} />
            <input ref={picker} aria-label="Profile image file" name="avatar" type="file" hidden accept={allowedImageTypes.join(",")} disabled={pending}
              onChange={event => {
                const selected = event.currentTarget.files?.item(0);
                event.currentTarget.value = "";
                if (!selected) return;
                const valid = isValidAvatar(selected);
                setUrlInput("");
                setGenerated(null);
                setFile(valid ? selected : null);
                setMessage(valid ? null : { error: true, text: imageGuidance });
              }} />
            {showWeb && <Stack spacing={1.5} component="section" aria-label="Find from web">
              <Typography variant="subtitle2">Find from web</Typography>
              <GitHubAvatarPicker imageUrl={imageUrl} pending={pending} onSelect={url => {
                setUrlInput(url);
                setFile(null);
                setGenerated(null);
                setMessage(null);
              }} />
              <Divider />
              <Typography variant="subtitle2">Generated avatars</Typography>
              <OptionRow direction="row" spacing={1} useFlexGap>
                {avatarStyles.map(style => {
                  const url = generatedAvatar(style, `${user.id}-${batch}`);
                  return <Button key={style} variant={generated?.url === url ? "contained" : "outlined"} aria-label={`Use ${style} avatar`}
                    aria-pressed={generated?.url === url} disabled={pending} onClick={() => {
                      setFile(null);
                      setUrlInput("");
                      setGenerated({ style, url });
                      setMessage(null);
                    }}><Avatar src={url} alt="" /></Button>;
                })}
              </OptionRow>
              <Button startIcon={<RefreshOutlined />} disabled={pending} onClick={() => { setBatch(current => current + 1); }}>Show more options</Button>
            </Stack>}
            <DialogActions>
              {(onCancel || image) && <Button disabled={pending} onClick={() => {
                setFile(null);
                setUrlInput("");
                setGenerated(null);
                setShowWeb(false);
                setChanging(false);
                setMessage(null);
                onCancel?.();
              }}>Cancel</Button>}
              <Button type="submit" variant="contained" disabled={pending || (!file && !generated && !imageUrl)}>
                {pending ? "Uploading…" : "Save avatar"}
              </Button>
            </DialogActions>
          </Stack>
        )}
        {afterSignup && <Button href="/verify-id" disabled={pending}>Continue to profile verification</Button>}
      </Stack>
  );
  return onSaved ? content : <RecordCard title="Avatar">{content}</RecordCard>;
}
