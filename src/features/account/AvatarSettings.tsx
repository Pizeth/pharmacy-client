"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Alert, Avatar, Button, DialogActions, Stack } from "@mui/material";
import { styled } from "@mui/material/styles";
import { useGetIdentity } from "@refinedev/core";
import { RecordCard } from "@/components/Tables/ResourceRecordPage";
import { getGeneratedAvatarUrl } from "@/lib/auth/generatedAvatar";
import { API_URL, TOKEN_KEY } from "@/types/constants";
import { AvatarInput, parseImageUrl, type AvatarStyle } from "./AvatarInput";

const maxAvatarBytes = 2 * 1024 * 1024;
const allowedImageTypes = ["image/jpeg", "image/png", "image/webp"];
const imageGuidance = "Choose a JPEG, PNG, or WebP image up to 2 MB.";
const isValidAvatar = (file: File) => allowedImageTypes.includes(file.type) && file.size > 0 && file.size <= maxAvatarBytes;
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

async function fetchGravatar(email: string, signal: AbortSignal) {
  const normalized = email.trim().toLowerCase();
  const bytes = new TextEncoder().encode(normalized);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  const url = new URL(`https://www.gravatar.com/avatar/${hash}`);
  url.searchParams.set("s", "256");
  url.searchParams.set("d", "404");
  url.searchParams.set("r", "g");
  if (signal.aborted) return null;
  const file = await fetchAvatar(url.href, signal);
  return isValidAvatar(file) ? new File([file], "Gravatar", { type: file.type }) : null;
}

function useSignupGravatar(email: string | undefined, chosen: { current: boolean }, select: (file: File) => void) {
  useEffect(() => {
    if (!email || chosen.current || typeof AbortController === "undefined") return;
    const controller = new AbortController();
    const timeout = setTimeout(() => { controller.abort(); }, 8_000);
    fetchGravatar(email, controller.signal).then(file => {
      if (file && !controller.signal.aborted && !chosen.current) select(file);
    }).catch(() => undefined).finally(() => { clearTimeout(timeout); });
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [email, chosen, select]);
}

function useAvatarFile() {
  const [selection, setSelection] = useState<{ file: File; preview: string } | null>(null);
  const previewRef = useRef<string | null>(null);
  const setFile = useCallback((file: File | null) => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    if (!file) {
      previewRef.current = null;
      setSelection(null);
      return;
    }
    const preview = URL.createObjectURL(file);
    previewRef.current = preview;
    setSelection({ file, preview });
  }, []);

  useEffect(() => () => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
  }, []);

  return { file: selection?.file ?? null, preview: selection?.preview ?? null, setFile };
}

async function resolveAvatarUploadCredential(userId: string | number, signal: AbortSignal) {
  const token = sessionStorage.getItem(TOKEN_KEY);
  const response = await fetch(new URL("/api/auth/get-session", API_URL), {
    credentials: token ? "omit" : "include",
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    cache: "no-store", redirect: "error", signal,
  });
  const session: { user?: { id?: string | number }; session?: { token?: string } } | null =
    response.ok ? await response.json() : null;
  const verifiedToken = token || session?.session?.token;
  if (String(session?.user?.id) !== String(userId) || !verifiedToken) {
    throw new Error("Your session changed. Sign in again before saving your avatar.");
  }
  return verifiedToken;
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
  const token = await resolveAvatarUploadCredential(userId, signal);
  if (signal.aborted) throw new DOMException("Avatar save aborted.", "AbortError");
  const response = await fetch(new URL("/api/account/settings/avatar", API_URL), {
    method: "PATCH",
    redirect: "error",
    credentials: "omit",
    signal,
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  if (!response.ok) throw new Error("Could not save your avatar. Try again or choose another image.");
  const body: { data?: { image?: unknown } } = await response.json();
  const uploadedImage = body.data?.image;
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
export function AvatarSettings({ user, afterSignup = false, onSaved, onPendingChange, onCancel }: {
  readonly user: { id: string | number; name: string; email?: string; image?: string | null };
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
  const avatarChosen = useRef(false);
  const { file, preview, setFile } = useAvatarFile();
  const [generated, setGenerated] = useState<{ style: AvatarStyle; url: string } | null>(null);
  const [urlInput, setUrlInput] = useState("");
  const imageUrl = parseImageUrl(urlInput);
  useSignupGravatar(afterSignup && !image ? user.email : undefined, avatarChosen, setFile);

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
    const signal = controller.signal;
    const timeout = setTimeout(() => { controller.abort(); }, 30_000);
    try {
      const uploadedImage = await saveCurrentAvatar(file, generated?.url ?? imageUrl, signal, user.id);
      setImage(uploadedImage);
      setFile(null);
      setGenerated(null);
      setUrlInput("");
      setChanging(false);
      setMessage({ error: false, text: "Avatar saved." });
      onSaved?.(uploadedImage);
    } catch (error) {
      if (signal.aborted) refreshIdentity({ throwOnError: false }).catch(() => undefined);
      const text = signal.aborted
        ? "Avatar saving timed out. The upload may have completed. Reload and check your avatar before retrying."
        : error instanceof Error ? error.message : "Could not upload your avatar.";
      setMessage({ error: true, text });
      return;
    } finally {
      clearTimeout(timeout);
      submitting.current = false;
      setPending(false);
      onPendingChange?.(false);
    }
    refreshIdentity({ throwOnError: false }).catch(() => undefined);
  }

  const content = (
      <Stack spacing={2}>
        <AvatarPreview src={generated?.url || imageUrl || preview || image || getGeneratedAvatarUrl(String(user.id))}
          slotProps={{ img: { referrerPolicy: "no-referrer", crossOrigin: imageUrl ? "anonymous" : undefined } }} alt="Avatar preview">{user.name.slice(0, 1)}</AvatarPreview>
        {message && <Alert severity={message.error ? "error" : "success"}>{message.text}</Alert>}
        {image && !changing && <Button onClick={() => { setMessage(null); setChanging(true); }}>Change avatar</Button>}
        {(!image || changing) && (
          <Stack component="form" spacing={2} onSubmit={event => { saveAvatar(event).catch(() => undefined); }}>
            <AvatarInput seed={String(user.id)} url={urlInput} disabled={pending}
              selectedGeneratedUrl={generated?.url} error={Boolean(urlInput && !imageUrl)}
              helperText={urlInput && !imageUrl ? "Enter a direct HTTPS image URL." : file?.name ?? (generated ? `Selected: ${generated.style}` : imageGuidance)}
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
              {(onCancel || image) && <Button disabled={pending} onClick={() => {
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
