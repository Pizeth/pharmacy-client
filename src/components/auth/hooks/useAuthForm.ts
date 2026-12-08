"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { useLogin, useRegister, type RefineError } from "@refinedev/core";
import { useRouter } from "next/navigation";
import { useSetAtom } from "jotai";
import { resetAllValidationsAtom } from "@/Stores/validationStore";
import { beginLoginAttempt, reportLoginFailure } from "@/lib/auth/loginFeedback";
import { loginSchema, registerSchema, type LoginValues, type RegisterValues } from "@/schema/auth.schema";
import { useAsyncFieldRule, usePasswordValidation } from "@/lib/hooks/useFieldValidation";
import hybridResolver from "@/lib/validations/hybridResolver";
import type { AsyncMap, AuthAction } from "@/types/auth";

const getDefaults = (mode: "signin" | "signup"): LoginValues | RegisterValues => mode === "signin"
  ? { identifier: "", password: "" }
  : {
    name: "",
    email: "",
    username: "",
    password: "",
    confirmPassword: "",
  };

const CAPTCHA_TTL_MS = 5 * 60 * 1000;

export function useAuthForm(mode: AuthAction, forgotPasswordUrl: string) {
  const isLogin = mode === "signin";
  const resetAllValidations = useSetAtom(resetAllValidationsAtom);
  const router = useRouter();
  const captchaTokenRef = useRef<{ token: string; receivedAt: number; mode: AuthAction } | null>(null);
  const submissionRef = useRef<symbol | null>(null);
  const [captchaSubmitting, setCaptchaSubmitting] = useState(false);
  const isCaptchaSubmitting = useCallback(() => submissionRef.current !== null, []);
  const [hasCaptchaToken, setHasCaptchaToken] = useState(false);
  const [captchaAttempt, setCaptchaAttempt] = useState(0);
  const setCaptchaToken = useCallback((token: string | null) => {
    if (token && submissionRef.current) return;
    captchaTokenRef.current = token ? { token, receivedAt: Date.now(), mode } : null;
    setHasCaptchaToken(Boolean(token));
  }, [mode]);
  const handleCaptchaExpire = useCallback(() => {
    setCaptchaToken(null);
  }, [setCaptchaToken]);
  const { validate: emailValidate, successFeedback: emailFeedback } = useAsyncFieldRule("email");
  const { validate: usernameValidate, successFeedback: usernameFeedback } = useAsyncFieldRule("username");
  const { validate: strengthRule } = usePasswordValidation("password");
  const asyncMap = useMemo(() => isLogin
    ? ({} as AsyncMap)
    : {
      email: emailValidate,
      username: usernameValidate,
      password: strengthRule,
    }, [isLogin, emailValidate, usernameValidate, strengthRule]);
  const schema = isLogin ? loginSchema : registerSchema;
  const resolver = useMemo(() => hybridResolver<LoginValues | RegisterValues>(schema, asyncMap), [schema, asyncMap]);
  const form = useForm<LoginValues | RegisterValues>({
    resolver,
    mode: "onChange",
    defaultValues: getDefaults(mode),
  });
  useEffect(() => {
    form.reset(getDefaults(mode));
    resetAllValidations();
  }, [mode, form, resetAllValidations]);
  const { mutate: login, isPending } = useLogin();
  const { mutate: register, isPending: isRegisterPending } = useRegister<RegisterValues & {
    captchaToken?: string | null;
  }>();
  const { handleSubmit } = form;
  const onSubmit = (values: LoginValues | RegisterValues) => {
    const captcha = captchaTokenRef.current;
    if (!captcha || captcha.mode !== mode || submissionRef.current || isPending || isRegisterPending) return;
    if (Date.now() - captcha.receivedAt >= CAPTCHA_TTL_MS) {
      setCaptchaToken(null);
      setCaptchaAttempt((attempt) => attempt + 1);
      return;
    }
    const submission = Symbol();
    submissionRef.current = submission;
    setCaptchaSubmitting(true);
    setCaptchaToken(null);
    const captchaToken = captcha.token;
    const onSettled = () => {
      if (submissionRef.current !== submission) return;
      submissionRef.current = null;
      setCaptchaSubmitting(false);
      setCaptchaAttempt((attempt) => attempt + 1);
    };
    try {
      if(isLogin) {
        beginLoginAttempt();
        login({ ...values, captchaToken }, {
          onSuccess: (data) => {
            if (submissionRef.current !== submission) return;
            if(!data.success) {
              const error = data.error as RefineError;
              if(error?.name === "EMAIL_NOT_VERIFIED") {
                const identifier = (values as LoginValues).identifier;
                router.replace(`/activate?email=${encodeURIComponent(identifier)}`);
                return;
              }
            }
          },
          onError: () => {
            if (submissionRef.current === submission) reportLoginFailure();
          },
          onSettled,
        });
      }
      else {
        register({ ...(values as RegisterValues), captchaToken }, {
          onSettled,
          onSuccess: (data) => {
            if (submissionRef.current !== submission) return;
            if(!data.success) {
              console.error("Registration failed:", data.error);
              return;
            }
          },
        });
      }
    } catch {
      if (submissionRef.current === submission) {
        if (isLogin) reportLoginFailure();
        else form.setError("root", { message: "Registration could not start. Please try again." });
      }
      onSettled();
    }
  };
  const handleForgotPassword = useCallback(() => {
    window.location.href = forgotPasswordUrl;
  }, [forgotPasswordUrl]);
  const isSubmitting = captchaSubmitting || isPending || isRegisterPending;
  const isReady = hasCaptchaToken && form.formState.isValid && !form.formState.isValidating && !isSubmitting;
  return { form, emailFeedback, usernameFeedback, isLogin, isSubmitting, isReady, handleSubmit, onSubmit, handleForgotPassword, captchaAttempt, setCaptchaToken, handleCaptchaExpire, isCaptchaSubmitting };
}
