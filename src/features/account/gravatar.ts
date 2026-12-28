"use client";

import { useEffect, useState } from "react";
import { registerSchema } from "@/schema/auth.schema";
import { AvatarNotFoundError, fetchAvatar, isValidAvatar } from "./avatarImage";

export async function fetchGravatar(email: string, signal: AbortSignal) {
  const normalized = email.trim().toLowerCase();
  const bytes = new TextEncoder().encode(normalized);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  const url = new URL(`https://www.gravatar.com/avatar/${hash}`);
  url.searchParams.set("s", "256");
  url.searchParams.set("d", "404");
  url.searchParams.set("r", "g");
  if (signal.aborted) return null;
  const file = await fetchAvatar(url.href, signal).catch(error => {
    if (error instanceof AvatarNotFoundError) return null;
    throw error;
  });
  if (!file) return null;
  return isValidAvatar(file) ? { url: url.href, file: new File([file], "Gravatar", { type: file.type }) } : null;
}

export function useGravatarLookup(email: string | undefined, attempt = 0) {
  const normalized = email?.trim().toLowerCase() ?? "";
  const validEmail = registerSchema.shape.email.safeParse(normalized).success ? normalized : "";
  const [match, setMatch] = useState<{ email: string; url?: string; failed?: boolean } | null>(null);

  useEffect(() => {
    setMatch(null);
    if (!validEmail) return undefined;
    if (typeof AbortController === "undefined") {
      setMatch({ email: validEmail, failed: true });
      return undefined;
    }
    return startLookup();

    function startLookup() {
      const controller = new AbortController();
      let timeout: ReturnType<typeof setTimeout> | undefined;
      const debounce = setTimeout(() => {
        timeout = setTimeout(() => {
          controller.abort();
          setMatch({ email: validEmail, failed: true });
        }, 8_000);
        fetchGravatar(validEmail, controller.signal).then(result => {
          if (!controller.signal.aborted) setMatch({ email: validEmail, url: result?.url });
        }).catch(() => {
          if (!controller.signal.aborted) setMatch({ email: validEmail, failed: true });
        }).finally(() => { clearTimeout(timeout); });
      }, 450);
      return () => {
        clearTimeout(debounce);
        clearTimeout(timeout);
        controller.abort();
      };
    }
  }, [validEmail, attempt]);

  return match?.email === validEmail ? match : null;
}
