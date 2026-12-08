"use client";

import type { TurnstileProps } from "@/interfaces/cloudflare.interface";
import { useColorScheme } from "@mui/material/styles";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { createChallenge } from "./challenge";
import { useTurnstileScript } from "./useTurnstileScript";
import type { TurnstileError, WidgetStatus, WidgetTheme } from "./types";


export const useTurnstile = ({
  siteKey,
  resetVersion = 0,
  isSubmitting,
  fadeDuration = 150,
  onSuccess,
  onExpire,
  onError,
}: TurnstileProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const refreshRef = useRef<((cosmetic?: boolean) => void) | null>(null);
  const resetVersionRef = useRef(resetVersion);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState<WidgetStatus>("loading");
  const [generation, setGeneration] = useState(0);
  const [error, setError] = useState<TurnstileError | null>(null);
  const [fading, setFading] = useState(false);
  const { mode, systemMode } = useColorScheme();
  const preferred = mode === "system" ? systemMode : mode;
  const desiredTheme = preferred === "dark" || preferred === "light" ? preferred : "auto";
  const [widgetTheme, setWidgetTheme] = useState<WidgetTheme | null>(null);

  const invalidate = useEffectEvent(() => onExpire?.());
  const fail = useEffectEvent((reason: TurnstileError) => {
    setError(reason);
    setStatus("error");
    onError?.();
  });
  const accept = useEffectEvent((token: string) => onSuccess(token));
  const readTheme = useEffectEvent(() => desiredTheme);
  const submissionActive = useEffectEvent(() => isSubmitting?.() ?? false);

  const scriptReady = useTurnstileScript(() => {
    setWidgetTheme(desiredTheme);
    setReady(true);
  }, () => {
    setError("initialization");
    setStatus("error");
    onError?.();
  });
  const scriptError = () => {
    setError("script");
    setStatus("error");
    onError?.();
  };
  const retry = () => {
    if (isSubmitting?.()) return;
    if (error === "script") {
      window.location.reload();
      return;
    }
    setError(null);
    setStatus("loading");
    if (ready) refreshRef.current?.();
    else scriptReady();
  };

  useEffect(() => {
    const api = window.turnstile;
    const container = containerRef.current;
    if (!ready || !api || !container || !siteKey.trim()) return undefined;

    const challenge = createChallenge();
    let widgetId: string | undefined;
    const theme = widgetTheme ?? readTheme();
    const canReceiveCallbacks = () => challenge.active && challenge.phase !== "error";
    const updatePhase = (next: WidgetStatus) => {
      challenge.transition(next);
      setStatus(next);
    };
    const refresh = (cosmetic = false) => {
      if (!challenge.canRefresh(cosmetic, submissionActive())) return;
      const nextTheme = readTheme();
      if (cosmetic && nextTheme === theme) return;
      // Cloudflare's reset reuses callbacks. Re-render to give each challenge
      // its own callback lifetime, including retries with identical test tokens.
      challenge.destroy();
      setWidgetTheme(nextTheme);
      setGeneration((value) => value + 1);
    };
    refreshRef.current = refresh;
    setStatus("idle");
    try {
      widgetId = api.render(container, {
        sitekey: siteKey,
        action: "auth_form",
        "refresh-expired": "never",
        "refresh-timeout": "auto",
        retry: "never",
        theme,
        size: "flexible",
        "response-field": false,
        callback: (token: string) => {
          if (!canReceiveCallbacks() || !token || challenge.phase === "success" || challenge.phase === "expired" || submissionActive()) return;
          setError(null);
          updatePhase("success");
          accept(token);
        },
        "expired-callback": () => {
          if (!canReceiveCallbacks()) return;
          updatePhase("expired");
          invalidate();
          refresh();
        },
        "error-callback": () => {
          if (!canReceiveCallbacks()) return true;
          challenge.transition("error");
          fail("widget");
          return true;
        },
        "unsupported-callback": () => {
          if (!canReceiveCallbacks()) return;
          challenge.transition("error");
          fail("unsupported");
        },
        "before-interactive-callback": () => {
          if (canReceiveCallbacks() && challenge.phase !== "success" && challenge.phase !== "expired" && !submissionActive()) updatePhase("interactive");
        },
        "after-interactive-callback": () => {
          if (challenge.active && challenge.phase === "interactive") updatePhase("idle");
        },
      });
    } catch {
      queueMicrotask(() => {
        if (!challenge.active) return;
        fail("widget");
      });
    }

    return () => {
      challenge.destroy();
      refreshRef.current = null;
      invalidate();
      if (widgetId !== undefined) {
        try {
          api.remove(widgetId);
        } catch {
          container.replaceChildren();
        }
      }
    };
  }, [ready, siteKey, widgetTheme, generation]);

  useEffect(() => {
    if (resetVersionRef.current === resetVersion) return;
    resetVersionRef.current = resetVersion;
    refreshRef.current?.();
  }, [resetVersion]);

  useEffect(() => {
    if (status !== "idle" || !widgetTheme || widgetTheme === desiredTheme) return undefined;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const duration = reducedMotion ? 0 : fadeDuration;
    const start = window.setTimeout(() => { setFading(duration > 0); }, 0);
    const finish = window.setTimeout(() => {
      refreshRef.current?.(true);
      setFading(false);
    }, duration);
    return () => {
      window.clearTimeout(start);
      window.clearTimeout(finish);
    };
  }, [status, widgetTheme, desiredTheme, fadeDuration]);

  return {
    containerRef,
    status,
    widgetTheme: widgetTheme ?? desiredTheme,
    scriptReady,
    scriptError,
    error: siteKey.trim() ? error : "configuration" as const,
    retry,
    fading: fading && status === "idle" && widgetTheme !== desiredTheme,
  };
};
