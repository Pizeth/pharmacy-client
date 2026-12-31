"use client";

import { useEffect, useState } from "react";
import { Button, Stack } from "@mui/material";
import { ResourcePage } from "@/components/layouts/ResourcePage";
import { ToastSurface } from "../LoginFeedback.styles";
import { clearSignup, matchesSignup } from "@/lib/auth/activation";
import { API_URL, TOKEN_KEY } from "@/types/constants";


export function SignupCallback() {
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    if (typeof AbortController === "undefined") {
      setChecking(false);
      return undefined;
    }
    const controller = new AbortController();
    const { signal } = controller;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = setTimeout(() => {
      clearTimeout(timer);
      controller.abort();
      setChecking(false);
    }, 10000);

    async function checkSession(attempt: number) {
      try {
        const response = await fetch(new URL("/api/auth/get-session", API_URL), {
          credentials: "include", cache: "no-store", redirect: "error", signal,
        });
        const session = response.ok ? await response.json() : null;
        const verified = session?.user?.emailVerified === true && await matchesSignup(session.user);
        if (verified && !signal.aborted) {
          try {
            sessionStorage.removeItem(TOKEN_KEY);
          } catch {
            // The verified cookie still works when storage is unavailable.
          }
          clearSignup(session.user);
          clearTimeout(timeout);
          window.location.replace("/settings?flow=signup");
          return;
        }
      } catch {
        if (signal.aborted) return;
      }
      if (signal.aborted) return;
      if (attempt < 2) {
        timer = setTimeout(() => { checkSession(attempt + 1).catch(() => { if (!signal.aborted) setChecking(false); }); }, 750 * (attempt + 1));
      } else {
        clearTimeout(timeout);
        setChecking(false);
      }
    }


    checkSession(0).catch(() => { if (!signal.aborted) setChecking(false); });
    return () => {
      controller.abort();
      clearTimeout(timer);
      clearTimeout(timeout);
    };
  }, []);

  return (
    <ResourcePage title="Activate account" maxWidth="sm" surface="form">
      <Stack spacing={3}>
        <ToastSurface role="status" severity="info" data-severity="info">
          {checking ? "Checking your verification status…"
            : "We couldn’t confirm a signed-in session. Sign in with your registration email to continue setting up your avatar."}
        </ToastSurface>
        {!checking && <>
          <Button variant="contained" href="/login?callbackUrl=%2Fsettings%3Fflow%3Dsignup">Sign in to continue</Button>
          <Button href="/activate">Request a new verification link</Button>
        </>}
      </Stack>
    </ResourcePage>
  );
}
