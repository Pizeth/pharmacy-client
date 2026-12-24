"use client";

import { useEffect, useState } from "react";
import { Button, Stack } from "@mui/material";
import { ResourcePage } from "@/components/layouts/ResourcePage";
import { ToastSurface } from "../LoginFeedback.styles";
import { TOKEN_KEY } from "@/types/constants";
import { authClient } from "@/lib/auth-client";

export function SignupCallback() {
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let timer: ReturnType<typeof setTimeout>;
    const timeout = setTimeout(() => {
      controller.abort();
      setChecking(false);
    }, 10000);

    async function checkSession(attempt: number) {
      try {
        const { data: session, error } = await authClient.getSession({
          fetchOptions: { cache: "no-store", signal },
        });
        if (!signal.aborted && !error && session?.user?.emailVerified === true) {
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

    // Let the verification cookie establish the session through the shared client.
    sessionStorage.removeItem(TOKEN_KEY);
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
