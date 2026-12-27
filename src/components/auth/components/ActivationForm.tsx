"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button, Stack, TextField, Typography } from "@mui/material";
import MarkEmailUnreadOutlined from "@mui/icons-material/MarkEmailUnreadOutlined";
import { ResourcePage } from "@/components/layouts/ResourcePage";
import { activationEmail, activationPath, readActivationEmail, rememberSignup, signupCallback } from "@/lib/auth/activation";
import { authClient } from "@/lib/auth-client";
import { ToastSurface } from "../LoginFeedback.styles";

export function ActivationForm({ initialEmail, failed }: { initialEmail: string; failed: boolean }) {
  const [email, setEmail] = useState(() => activationEmail(initialEmail));
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "verified" | "error">("idle");
  useEffect(() => {
    if (!initialEmail) setEmail(readActivationEmail());
  }, [initialEmail]);
  const sending = status === "sending";
  const valid = activationEmail(email);

  async function resend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid || sending) return;
    setStatus("sending");
    try {
      const callbackURL = signupCallback();
      const result = await authClient.sendVerificationEmail({ email: valid, callbackURL });
      if (!result.error) {
        activationPath(valid);
        await rememberSignup(callbackURL, undefined, valid);
      }
      setStatus(result.error?.code === "EMAIL_ALREADY_VERIFIED" ? "verified" : result.error ? "error" : "sent");
    } catch {
      setStatus("error");
    }
  }

  return (
    <ResourcePage title="Activate account" maxWidth="sm" surface="form">
      <Stack component="form" spacing={3} onSubmit={event => { resend(event).catch(() => { setStatus("error"); }); }}>
        <Stack spacing={1}>
          <Typography align="center"><MarkEmailUnreadOutlined color="primary" fontSize="large" /></Typography>
          <Typography align="center" variant="h5" component="h1">Check your email</Typography>
          <Typography align="center" color="text.secondary">
            Open the latest verification link to activate your account. Use this browser to finish setting up your avatar.
          </Typography>
        </Stack>
        {failed && status === "idle" && <ToastSurface role="alert" severity="warning" data-severity="warning">This link could not be verified. Request a new link below.</ToastSurface>}
        <TextField label="Registration email" type="email" required autoComplete="email"
          value={email} disabled={sending} error={Boolean(email) && !valid}
          helperText={email && !valid ? "Enter a valid email address." : "Check your spam folder before requesting another link."}
          onChange={event => { setEmail(event.target.value); setStatus("idle"); }} />
        {status === "sent" && <ToastSurface severity="success" data-severity="success" role="status">If this account needs verification, check your inbox for a new link.</ToastSurface>}
        {status === "error" && <ToastSurface role="alert" severity="error" data-severity="error">We couldn’t request a link. Please try again later.</ToastSurface>}
        {status === "verified" && <ToastSurface severity="success" data-severity="success" role="status">Your email is already verified. Continue to sign in.</ToastSurface>}
        <Button type="submit" variant="contained" disabled={!valid || sending || status === "verified"}>
          {sending ? "Requesting link…" : "Resend verification email"}
        </Button>
        <Button href="/login?callbackUrl=%2Fsettings%3Fflow%3Dsignup">Back to sign in</Button>
      </Stack>
    </ResourcePage>
  );
}
