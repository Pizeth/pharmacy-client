"use client";
import type { FieldSuccessFeedback } from "@/interfaces/component-props.interface";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { verifySchema, VerifyValues } from "@/schema/auth.schema";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import hybridResolver from "@/lib/validations/hybridResolver";
import { useAsyncFieldRule } from "@/lib/hooks/useFieldValidation";
import { AsyncMap } from "@/types/auth";
import { styled } from "@mui/material/styles";
import TextField from "@/components/inputs/textfield";
import AccountBoxIcon from "@mui/icons-material/AccountBox";
import VerifiedUserOutlined from "@mui/icons-material/VerifiedUserOutlined";
import LogoutRounded from "@mui/icons-material/LogoutRounded";
import Button from "@mui/material/Button";
import { useGetIdentity, useLogout } from "@refinedev/core";
import Alert from "@mui/material/Alert";
import Stack from "@mui/material/Stack";
import MuiTextField from "@mui/material/TextField";
import { authClient } from "@/lib/auth-client";
import { normalizeInternalRedirectTarget } from "@/lib/auth/redirectTarget";

import { ToastSurface } from "@/components/auth/LoginFeedback.styles";
import { ResourcePage } from "@/components/layouts/ResourcePage";
import { ResourceActionButton } from "@/components/buttons";
import { resourceNeumorphicStyles } from "@/components/buttons/resourceNeumorphicStyles";
import { linkEmployee } from "@/features/account/linkEmployee";

const PREFIX = "RazethVerifyIdForm";

const FormContainer = styled("form", {
  name: PREFIX, slot: "Form", overridesResolver: (_props, styles) => styles.form,
})(({ theme }) => ({
  // Align the control edges independently of the validation text below the field.
  "--verify-control-height": theme.spacing(5),
  display: "flex",
  alignItems: "flex-start",
  justifyContent: "center",
  gap: theme.spacing(2),
  "& .MuiFormControl-root": { marginBlock: 0, minWidth: 0 },
  "& .MuiInputBase-root": { height: "var(--verify-control-height)" },
  width: "100%", maxWidth: 600, boxSizing: "border-box", alignSelf: "center", marginInline: "auto", paddingBlock: theme.spacing(4),
  [theme.breakpoints.down("sm")]: { flexDirection: "column", alignItems: "stretch" },
}));

const VerifyButton = styled(ResourceActionButton, {
  name: PREFIX, slot: "Submit", overridesResolver: (_props, styles) => styles.submit,
})(({ theme }) => ({
  "&&": {
    ...resourceNeumorphicStyles(theme), flexShrink: 0, whiteSpace: "nowrap",
    height: "var(--verify-control-height)", paddingInline: theme.spacing(3),
  },
}));
const VerificationAlert = styled(ToastSurface, {
  name: PREFIX, slot: "Alert", overridesResolver: (_props, styles) => styles.alert,
})(({ theme }) => ({
  "& .MuiAlert-action": { flexShrink: 0, marginRight: 0 },
  [theme.breakpoints.down("sm")]: {
    flexWrap: "wrap",
    "& .MuiAlert-message": { flex: 1 },
    "& .MuiAlert-action": { marginLeft: "auto", paddingTop: theme.spacing(1) },
  },
}));

function OfficerIdInput({ successFeedback }: { successFeedback?: FieldSuccessFeedback }) {
  return (
    <TextField
      name="officialId" successFeedback={successFeedback}
      margin="none" size="small"
      label="អត្តលេខមន្រ្តីរាជការ"
      required
      iconStart={<AccountBoxIcon />}
      fullWidth
      slotProps={{
        htmlInput: {
          inputMode: "numeric",
          pattern: "[0-9]*",
        },
      }} // Brings up the numeric keypad on mobile devices
      onKeyDown={(e) => {
        if (
          e.ctrlKey ||
          e.metaKey ||
          [
            "Enter",
            "Backspace",
            "Delete",
            "Tab",
            "ArrowLeft",
            "ArrowRight",
            "Home",
            "End",
          ].includes(e.key)
        ) {
          return;
        }

        if (!/^\d$/.test(e.key)) {
          e.preventDefault();
        }
      }}
    />
  );
}

export default function VerifyIdPage() {
  const { mutate: logout, isPending: signingOut } = useLogout();
  const { refetch: refreshIdentity } = useGetIdentity();
  const { data: session } = authClient.useSession();
  const user = session?.user;
  const hasPlaceholder = user?.email.toLowerCase().endsWith("@telegram.placeholder.invalid") ?? false;
  const accounts = useQuery({
    queryKey: ["verify-id-sign-in-methods", user?.id],
    enabled: Boolean(user && !user.emailVerified && !hasPlaceholder),
    queryFn: async () => {
      const result = await authClient.listAccounts();
      if (result.error) throw new Error(result.error.message);
      return result.data;
    },
  });
  const needsEmail = hasPlaceholder || (!user?.emailVerified && accounts.data?.some(account => account.providerId === "telegram"));
  const [emailFeedback, setEmailFeedback] = useState<{ message: string; severity: "info" | "error" } | null>(null);
  const [sendingEmail, setSendingEmail] = useState(false);
  const awaitingSignInMethods = !user || (!user.emailVerified && !hasPlaceholder && accounts.isPending);
  const router = useRouter();
  const searchParams = useSearchParams();

  async function sendEmailVerification(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email") ?? "").trim();
    if (email.toLowerCase().endsWith("@telegram.placeholder.invalid")) {
      setEmailFeedback({ severity: "error", message: "Enter an email address you can receive mail at." });
      return;
    }
    setSendingEmail(true);
    setEmailFeedback(null);
    try {
      const callbackURL = new URL(window.location.pathname + window.location.search, window.location.origin).href;
      const verifyingCurrentEmail = email.toLowerCase() === user?.email.toLowerCase();
      const result = verifyingCurrentEmail
        ? await authClient.sendVerificationEmail({ email, callbackURL })
        : await authClient.changeEmail({ newEmail: email, callbackURL });
      if (result.error) throw new Error(result.error.message);
      setEmailFeedback({
        severity: "info",
        message: verifyingCurrentEmail
          ? "Open the verification link in your inbox, then return here to enter your officer ID."
          : "Open the email change link. Then return here and request a verification link for the new address.",
      });
    } catch (error) {
      setEmailFeedback({ severity: "error", message: error instanceof Error ? error.message : "Could not send verification email." });
    } finally {
      setSendingEmail(false);
    }
  }

  // const [error, setError] = useState<string | null>(null);
  // const [loading, setLoading] = useState(false);

  const { validate: officialIdValidate, successFeedback: officialIdFeedback } = useAsyncFieldRule("officialId");

  const asyncMap = useMemo(
    () => ({ officialId: officialIdValidate }) as AsyncMap,
    [officialIdValidate],
  );

  const schema = verifySchema;

  const form = useForm({
    resolver: hybridResolver(schema, asyncMap),
    mode: "onChange",
    defaultValues: {
      officialId: "",
      activationCode: "",
    },
  });

  // Intercept typing updates and instantly wipe out any letters
  const currentId = useWatch({ control: form.control, name: "officialId" });
  useEffect(() => {
    if (currentId && /[^0-9]/.test(currentId)) {
      form.setValue("officialId", currentId.replace(/[^0-9]/g, ""), {
        shouldValidate: true,
      });
    }
  }, [currentId, form]);

  const { handleSubmit, formState: { isValid, isValidating, isSubmitting } } = form;
  const [linkError, setLinkError] = useState("");
  const onSubmit = async ({ officialId, activationCode }: VerifyValues) => {
    if (!user) return;
    setLinkError("");
    try {
      await linkEmployee(user.id, officialId, activationCode.trim());
    } catch (error) {
      setLinkError(error instanceof Error && error.constructor === Error
        ? error.message : "Could not confirm the link. Refresh to check your account before trying again.");
      return;
    }
    const destination = normalizeInternalRedirectTarget(searchParams.get("callbackUrl"), "/dashboard");
    try {
      const result = await refreshIdentity();
      if (result.isError || !result.data) {
        window.location.replace(destination);
        return;
      }
    } catch {
      window.location.replace(destination);
      return;
    }
    router.replace(destination);
  };
  const officerIdForm = (
    <FormProvider {...form}>
      <FormContainer onChange={() => { setLinkError(""); }} onSubmit={event => {
        handleSubmit(onSubmit)(event).catch(() => {
          setLinkError("Could not refresh your account. Reload the page to check the link.");
        });
      }}>
        <OfficerIdInput successFeedback={officialIdFeedback} />
        <TextField name="activationCode" label="Activation code" type="password" autoComplete="one-time-code" required margin="none" size="small" fullWidth />
        <VerifyButton loading={isSubmitting} disabled={!isValid || isValidating || isSubmitting}
          type="submit" variant="contained" startIcon={<VerifiedUserOutlined />}>ផ្ទៀងផ្ទាត់</VerifyButton>
      </FormContainer>
    </FormProvider>
  );

  return (
    <ResourcePage title="Verify identity" showHeader={false} maxWidth="md">
      <Stack spacing={2}>
      <VerificationAlert severity="info" data-severity="info" role="status" action={<ResourceActionButton startIcon={<LogoutRounded />} onClick={() => logout()} disabled={signingOut}>Sign out</ResourceActionButton>}>
        If your officer ID is already linked, sign in with the method you used for that account.
        You can manage connected sign-in methods in Account settings.
      </VerificationAlert>
      {linkError && <ToastSurface severity="error" data-severity="error">{linkError}</ToastSurface>}
      {needsEmail ? (
        <Stack component="form" spacing={2} onSubmit={event => { sendEmailVerification(event).catch(() => { console.error("Account settings request failed."); }); }}>
          <Alert severity="info">Add a real email address, confirm the change from your inbox, then verify that address before linking your officer ID.</Alert>
          {emailFeedback && <Alert severity={emailFeedback.severity}>{emailFeedback.message}</Alert>}
          <MuiTextField name="email" type="email" label="Email address" required defaultValue={hasPlaceholder ? "" : user?.email} />
          <Button type="submit" variant="contained" loading={sendingEmail}>Send verification email</Button>
        </Stack>
      ) : awaitingSignInMethods ? (
        <Alert severity="info">Checking your sign-in methods…</Alert>
      ) : accounts.isError ? (
        <Alert severity="error" action={<Button onClick={() => { accounts.refetch().catch(() => { console.error("Account settings request failed."); }); }}>Retry</Button>}>Could not check your sign-in methods.</Alert>
      ) : (
        officerIdForm
      )}
      </Stack>
    </ResourcePage>
  );
}
