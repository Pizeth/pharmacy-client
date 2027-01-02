"use client";

import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { Alert, Avatar, Button, DialogActions, Stack } from "@mui/material";
import { styled } from "@mui/material/styles";
import { useGetIdentity } from "@refinedev/core";
import { RecordCard } from "@/components/Tables/ResourceRecordPage";
import { getGeneratedAvatarUrl } from "@/lib/auth/generatedAvatar";
import { resolveAccountCredential } from "./accountCredential";
import { API_URL } from "@/types/constants";
import { AvatarInput, parseImageUrl, type AvatarStyle } from "./AvatarInput";

import { fetchAvatar, imageGuidance, isValidAvatar } from "./avatarImage";
import { fetchGravatar } from "./gravatar";
import { clearSignupAvatar, readSignupAvatar } from "./signupAvatarDraft";

function useSignupGravatar(email: string | undefined, chosen: { current: boolean }, select: (file: File) => void) {
  useEffect(() => {
    return email && !chosen.current && typeof AbortController !== "undefined" ? startLookup(email) : undefined;

    function startLookup(email: string) {
      const controller = new AbortController();
      const timeout = setTimeout(() => { controller.abort(); }, 8_000);
      fetchGravatar(email, controller.signal).then(result => {
        if (result && !controller.signal.aborted && !chosen.current) {
          chosen.current = true;
          select(result.file);
        }
      }).catch(() => undefined).finally(() => { clearTimeout(timeout); });
      return () => {
        clearTimeout(timeout);
        controller.abort();
      };
    }
  }, [email, chosen, select]);
}

function useAvatarFile() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    const url = file ? URL.createObjectURL(file) : null;
    setPreview(url);
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [file]);

  return { file, preview, setFile };
}

export async function saveCurrentAvatar(file: File | null | undefined, sourceUrl: string | null | undefined, signal: AbortSignal, userId: string | number) {
  let avatar = file;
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
  const token = await resolveAccountCredential(userId, signal);
  if (signal.aborted) throw new DOMException("Avatar save aborted.", "AbortError");
  let response: Response;
  try {
    response = await fetch(new URL("/api/account/settings/avatar", API_URL), {
      method: "PATCH",
      redirect: "error",
      credentials: "omit",
      signal,
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    throw new Error("Your avatar may have been saved. Reload the page and check your avatar before retrying.");
  }
  if (!response.ok) throw new Error("Could not save your avatar. Try again or choose another image.");
  const body: { data?: { image?: unknown } } | null = await response.json().catch(() => {
    throw new Error("The upload response was incomplete. Reload the page to check your avatar.");
  });
  const uploadedImage = body?.data?.image;
  if (typeof uploadedImage !== "string") throw new Error("The upload response was incomplete. Reload the page to check your avatar.");
  return uploadedImage;
}

const AvatarPreview = styled(Avatar, { name: "RazethAvatarSettings", slot: "Preview" })(({ theme }) => ({
  alignSelf: "center",
  width: 136,
  height: 136,
  fontSize: theme.typography.h3.fontSize,
  border: "1px solid",
  borderColor: theme.palette.divider,
  [theme.breakpoints.down("sm")]: { width: 112, height: 112 },
}));
function AccountAvatarPreview({ user, image, preview, generated, imageUrl }: {
  user: { id: string | number; name: string };
  image?: string | null;
  preview?: string | null;
  generated: { url: string } | null;
  imageUrl?: string | null;
}) {
  return (
        <AvatarPreview src={generated?.url || imageUrl || preview || image || getGeneratedAvatarUrl(String(user.id))}
          slotProps={{ img: { referrerPolicy: "no-referrer", crossOrigin: generated?.url || imageUrl ? "anonymous" : undefined } }} alt="Avatar preview">{user.name.slice(0, 1)}</AvatarPreview>
  );
}

export function AvatarSettings({ user, afterSignup = false, onSaved, onPendingChange, onCancel }: {
  readonly user: { id: string | number; name: string; email?: string; image?: string | null };
  readonly afterSignup?: boolean;
  readonly onSaved?: (image: string) => void;
  readonly onPendingChange?: (pending: boolean) => void;
  readonly onCancel?: () => void;
}) {
  const { refetch: refreshIdentity } = useGetIdentity<{ id: string | number; image?: string | null }>({ queryOptions: { enabled: false } });
  const latestImage = useRef(user.image);
  const lastSave = useRef<AbortController | null>(null);
  useLayoutEffect(() => {
    latestImage.current = user.image;
  }, [user.image]);
  const [savedImage, setSavedImage] = useState<{ base?: string | null; value: string } | null>(null);
  const image = savedImage && savedImage.base === user.image ? savedImage.value : user.image;
  useEffect(() => {
    if (savedImage && savedImage.base !== user.image) setSavedImage(null);
  }, [savedImage, user.image]);
  const [changing, setChanging] = useState(Boolean(onSaved));
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);
  const [pending, setPending] = useState(false);
  const submitting = useRef(false);
  const upload = useRef<AbortController | null>(null);
  useEffect(() => () => {
    lastSave.current = null;
    upload.current?.abort();
    upload.current = null;
  }, []);
  const avatarChosen = useRef(false);
  const [draftChecked, setDraftChecked] = useState(false);
  const { file, preview, setFile } = useAvatarFile();
  const [generated, setGenerated] = useState<{ style: AvatarStyle; url: string } | null>(null);
  const [urlInput, setUrlInput] = useState("");
  const imageUrl = parseImageUrl(urlInput);
  const hasUrlInput = urlInput.trim().length > 0;
  useEffect(() => {
    if (!afterSignup || image || avatarChosen.current) return undefined;
    let active = true;
    readSignupAvatar(user.id).then(draft => {
      if (!active) return;
      setDraftChecked(true);
      if (!draft || avatarChosen.current) return;
      avatarChosen.current = true;
      setFile(draft);
    }).catch(() => { if (active) setDraftChecked(true); });
    return () => { active = false; };
  }, [afterSignup, image, user.id, setFile]);
  useSignupGravatar(afterSignup && draftChecked && !image ? user.email : undefined, avatarChosen, setFile);

  async function saveAvatar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    if (typeof AbortController === "undefined") {
      setMessage({ error: true, text: "Avatar upload requires a browser that supports request cancellation." });
      return;
    }
    avatarChosen.current = true;
    submitting.current = true;
    setPending(true);
    onPendingChange?.(true);
    setMessage(null);
    const controller = new AbortController();
    upload.current = controller;
    const signal = controller.signal;
    const timeout = setTimeout(() => { controller.abort(); }, 30_000);
    try {
      const uploadedImage = await saveCurrentAvatar(file, generated?.url ?? imageUrl, signal, user.id);
      if (upload.current !== controller) return;
      clearSignupAvatar(user.id);
      const saved = { base: latestImage.current, value: uploadedImage };
      lastSave.current = controller;
      setSavedImage(saved);
      const concurrentRefresh = user.image !== saved.base;
      const refresh = () => refreshIdentity({ throwOnError: false }).catch(() => undefined);
      const isCurrent = () => lastSave.current === controller && !signal.aborted;
      const fallback = { image: uploadedImage, confirmed: false };
      const parentAtReconcile = latestImage.current;
      const reconcile = async () => {
        let result = await refresh();
        if (!isCurrent()) return fallback;
        if (concurrentRefresh && (result?.error || !result?.data || String(result.data.id) !== String(user.id))) {
          result = await refresh();
        }
        if (!isCurrent() || result?.error || !result?.data || String(result.data.id) !== String(user.id)) return fallback;
        const avatar = result.data.image;
        if (!avatar || avatar === user.image || avatar === image || avatar === saved.base) return fallback;
        setSavedImage(previous => previous === saved ? { ...saved, value: avatar } : previous);
        return { image: avatar, confirmed: true };
      };
      const reconciliation = reconcile().catch(() => fallback);
      let outcome = fallback;
      if (onSaved && !signal.aborted) {
        const timeoutResult = new Promise<typeof fallback>(resolve => {
          signal.addEventListener("abort", () => { resolve(fallback); }, { once: true });
        });
        outcome = await Promise.race([reconciliation, timeoutResult]);
        if (upload.current !== controller) return;
      }
      setFile(null);
      setGenerated(null);
      setUrlInput("");
      setChanging(false);
      setMessage({ error: false, text: "Avatar saved." });
      const parentImage = latestImage.current;
      const finalImage = outcome.confirmed
        ? outcome.image
        : parentImage && parentImage !== parentAtReconcile
        ? parentImage
        : !outcome.confirmed && parentImage && parentImage !== saved.base
        ? parentImage
        : outcome.image;
      onSaved?.(finalImage);
    } catch (error) {
      if (upload.current !== controller) return;
      if (signal.aborted) refreshIdentity({ throwOnError: false }).catch(() => undefined);
      const text = signal.aborted
        ? "Avatar saving timed out. The upload may have completed. Reload and check your avatar before retrying."
        : error instanceof Error ? error.message : "Could not upload your avatar.";
      setMessage({ error: true, text });
      return;
    } finally {
      clearTimeout(timeout);
      if (upload.current === controller) {
        upload.current = null;
        submitting.current = false;
        setPending(false);
        onPendingChange?.(false);
      }
    }
  }

  const content = (
      <Stack spacing={2}>
        <AccountAvatarPreview user={user} image={image} preview={preview} generated={generated} imageUrl={imageUrl} />
        {message && <Alert severity={message.error ? "error" : "success"}>{message.text}</Alert>}
        {image && !changing && <Button onClick={() => { setMessage(null); setChanging(true); }}>Change avatar</Button>}
        {(!image || changing) && (
          <Stack component="form" spacing={2} onSubmit={event => { saveAvatar(event).catch(() => undefined); }}>
            <AvatarInput seed={String(user.id)} url={urlInput} disabled={pending}
              selectedGeneratedUrl={generated?.url} error={Boolean(hasUrlInput && !imageUrl)}
              helperText={hasUrlInput && !imageUrl ? "Enter a direct HTTPS image URL." : file?.name ?? (generated ? `Selected: ${generated.style}` : imageGuidance)}
              onUrlChange={url => {
                avatarChosen.current = true;
                setUrlInput(url);
                setFile(null);
                setGenerated(null);
                setMessage(null);
              }}
              onFileChange={selected => {
                avatarChosen.current = true;
                const valid = isValidAvatar(selected);
                setUrlInput("");
                setGenerated(null);
                setFile(valid ? selected : null);
                setMessage(valid ? null : { error: true, text: imageGuidance });
              }}
              onGenerated={(style, url) => {
                avatarChosen.current = true;
                setFile(null);
                setUrlInput("");
                setGenerated({ style, url });
                setMessage(null);
              }} />
            <DialogActions>
              {(onCancel || image) && <Button type="button" disabled={pending} onClick={() => {
                avatarChosen.current = true;
                setFile(null);
                setUrlInput("");
                setGenerated(null);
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
