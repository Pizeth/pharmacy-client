"use client";

import { useEffect, useRef, useState } from "react";
import { Alert, Avatar, Button, Divider, IconButton, InputAdornment, Stack, TextField, Tooltip, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";
import CloudUploadOutlined from "@mui/icons-material/CloudUploadOutlined";
import PublicOutlined from "@mui/icons-material/PublicOutlined";
import RefreshOutlined from "@mui/icons-material/RefreshOutlined";
import SearchOutlined from "@mui/icons-material/SearchOutlined";
import { API_URL } from "@/types/constants";

const avatarStyles = ["adventurer", "bottts", "personas", "pixel-art"] as const;
export type AvatarStyle = typeof avatarStyles[number];

export function parseImageUrl(value: string) {
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

function generatedAvatar(style: AvatarStyle, seed: string) {
  const url = new URL(`/images/${style}/png`, API_URL);
  url.searchParams.set("seed", seed);
  url.searchParams.set("size", "256");
  return url.href;
}

const OptionRow = styled(Stack, { name: "RazethAvatarSettings", slot: "OptionRow" })({
  flexWrap: "wrap",
});

function GitHubAvatarPicker({ imageUrl, pending, onSelect }: { imageUrl: string | null; pending: boolean; onSelect: (url: string) => void }) {
  const [githubUsername, setGithubUsername] = useState("");
  const [webAvatar, setWebAvatar] = useState<string | null>(null);
  const [webError, setWebError] = useState("");
  const [searching, setSearching] = useState(false);
  const lookup = useRef<AbortController | null>(null);
  useEffect(() => () => {
    lookup.current?.abort();
    lookup.current = null;
  }, []);
  const githubHandle = githubUsername.trim();
  const validGitHubHandle = /^[a-z\d-]{1,39}$/i.test(githubHandle) &&
    !githubHandle.startsWith("-") && !githubHandle.endsWith("-");

  const canSearch = validGitHubHandle && !pending && !searching;

  async function findGitHubAvatar() {
    if (lookup.current) return;
    if (typeof AbortController === "undefined") {
      setWebError("Paste a direct image URL to use a GitHub avatar.");
      return;
    }
    const controller = new AbortController();
    lookup.current = controller;
    const timeout = setTimeout(() => { controller.abort(); }, 10_000);
    setSearching(true);
    setWebError("");
    setWebAvatar(null);
    try {
      const response = await fetch(`https://api.github.com/users/${githubHandle}`, {
        credentials: "omit",
        redirect: "error",
        referrerPolicy: "no-referrer",
        signal: controller.signal,
      });
      if (lookup.current !== controller) return;
      if (response.status === 404) {
        setWebError("GitHub profile not found. Check the username and try again.");
        return;
      }
      if (!response.ok) throw new Error();
      const profile: { avatar_url?: unknown } = await response.json();
      const avatar = typeof profile.avatar_url === "string" ? parseImageUrl(profile.avatar_url) : undefined;
      if (!avatar || new URL(avatar).origin !== "https://avatars.githubusercontent.com") throw new Error();
      if (lookup.current === controller) setWebAvatar(avatar);
    } catch {
      if (lookup.current === controller) setWebError("Could not load the GitHub avatar. Try again or paste a direct image URL.");
    } finally {
      clearTimeout(timeout);
      if (lookup.current === controller) {
        lookup.current = null;
        setSearching(false);
      }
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
                  if (canSearch) findGitHubAvatar().catch(() => { setWebError("Could not load the GitHub avatar."); });
                }}
                slotProps={{ input: { endAdornment: <InputAdornment position="end">
                  <Tooltip title="Find GitHub avatar">
                    <span><IconButton type="button" aria-label="Find GitHub avatar" disabled={!canSearch}
                      onClick={() => { findGitHubAvatar().catch(() => { setWebError("Could not load the GitHub avatar."); }); }}><SearchOutlined /></IconButton></span>
                  </Tooltip>
                </InputAdornment> } }} />
              {searching && <Typography component="output" variant="body2">Looking up GitHub avatar…</Typography>}
              {webError && <Alert severity="warning">{webError}</Alert>}
              {webAvatar && <OptionRow direction="row">
                <Button type="button" variant={imageUrl === webAvatar ? "contained" : "outlined"} disabled={pending}
                  aria-pressed={imageUrl === webAvatar}
                  onClick={() => { onSelect(webAvatar); }}>Use GitHub avatar</Button>
              </OptionRow>}
  </>;
}

export function AvatarInput({ seed, url, selectedGeneratedUrl, disabled, disableUrl, error, helperText,
  fileLabel = "Profile image file", urlLabel = "Profile image", onUrlChange, onFileChange, onGenerated }: {
  seed: string;
  url: string;
  selectedGeneratedUrl?: string;
  disabled: boolean;
  disableUrl?: boolean;
  error: boolean;
  helperText: string;
  fileLabel?: string;
  urlLabel?: string;
  onUrlChange: (url: string) => void;
  onFileChange: (file: File) => void;
  onGenerated: (style: AvatarStyle, url: string) => void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const [showWeb, setShowWeb] = useState(false);
  const [batch, setBatch] = useState(0);
  const urlDisabled = disabled || disableUrl;
  const webButton = <Tooltip title="Find from web">
    <span><IconButton type="button" aria-label="Find from web" aria-expanded={showWeb} disabled={urlDisabled}
      onClick={() => { setShowWeb(current => !current); }}><PublicOutlined /></IconButton></span>
  </Tooltip>;
  const uploadButton = <Tooltip title="Upload image">
    <span><IconButton type="button" aria-label="Upload image" disabled={disabled}
      onClick={() => { picker.current?.click(); }}><CloudUploadOutlined /></IconButton></span>
  </Tooltip>;
  return <Stack spacing={1.5} useFlexGap>
    <TextField label={urlLabel} type="url" value={url} disabled={urlDisabled}
      placeholder="Enter an image URL or choose an image"
      error={error} helperText={helperText}
      onChange={event => { onUrlChange(event.target.value); }}
      slotProps={{ input: { endAdornment: <InputAdornment position="end">
        {webButton}{uploadButton}
      </InputAdornment> } }} />
    <input ref={picker} aria-label={fileLabel} name="avatar" type="file" hidden accept="image/jpeg,image/png,image/webp" disabled={disabled}
      onChange={event => {
        const selected = event.currentTarget.files?.[0];
        event.currentTarget.value = "";
        if (selected) onFileChange(selected);
      }} />
    {showWeb && !disableUrl && <Stack spacing={1.5} useFlexGap component="section" aria-label="Find from web">
      <Typography variant="subtitle2">Find from web</Typography>
      <GitHubAvatarPicker imageUrl={parseImageUrl(url)} pending={disabled} onSelect={onUrlChange} />
      <Divider />
      <Typography variant="subtitle2">Generated avatars</Typography>
      <OptionRow direction="row" spacing={1} useFlexGap>
        {avatarStyles.map(style => {
          const suggestion = generatedAvatar(style, `${seed}-${batch}`);
          const selected = (selectedGeneratedUrl ?? url) === suggestion;
          return <Button key={style} type="button" variant={selected ? "contained" : "outlined"} aria-label={`Use ${style} avatar`}
            aria-pressed={selected} disabled={disabled} onClick={() => { onGenerated(style, suggestion); }}>
            <Avatar src={suggestion} alt="" slotProps={{ img: { crossOrigin: "anonymous" } }} />
          </Button>;
        })}
      </OptionRow>
      <Button type="button" startIcon={<RefreshOutlined />} disabled={disabled} onClick={() => { setBatch(current => current + 1); }}>Show more options</Button>
    </Stack>}
  </Stack>;
}
