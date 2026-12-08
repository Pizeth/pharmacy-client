"use client";

import type { TurnstileProps } from "@/interfaces/cloudflare.interface";
import Box from "@mui/material/Box";
import { styled, useColorScheme } from "@mui/material/styles";
import Script from "next/script";
import { useEffect, useEffectEvent, useRef, useState } from "react";

declare global {
  interface Window {
    turnstile?: {
      render: (container: HTMLElement, options: object) => string;
      reset: (widgetId: string) => void;
      remove: (widgetId: string) => void;
    };
  }
}

const PREFIX = "RazethTurnstile";
const API_READY_CHECK_MS = 50;
const API_READY_TIMEOUT_MS = 5000;
type WidgetTheme = "dark" | "light" | "auto";
type WidgetStatus = "loading" | "idle" | "interactive" | "success" | "error";

const Root = styled(Box, {
  name: PREFIX,
  slot: "Root",
  shouldForwardProp: (prop) => prop !== "status",
  overridesResolver: (_props, styles) => styles.root,
})<{ status: WidgetStatus }>(({ theme, status }) => ({
  width: "100%",
  margin: theme.spacing(1, 0),
  borderRadius: "15px",
  border: `0.5px solid ${theme.vars.palette.divider}`,
  borderColor:
    status === "error"
      ? theme.vars.palette.error.main
      : status === "success"
        ? theme.vars.palette.primary.main
        : theme.vars.palette.divider,
  background: theme.vars.palette.background.paper,
  overflow: "hidden",
  boxShadow: theme.vars.palette.customShadows?.neumorphic,
  transition: theme.transitions.create(["border-color", "box-shadow"], {
    duration: theme.transitions.duration.short,
  }),
}));

const Viewport = styled("div", {
  name: PREFIX,
  slot: "Viewport",
  shouldForwardProp: (prop) => prop !== "widgetTheme",
})<{ widgetTheme: WidgetTheme }>(({ widgetTheme }) => ({
  width: "100%",
  clipPath: widgetTheme === "dark" ? "inset(1px round 2px)" : undefined,
}));

const Mount = styled("div", { name: PREFIX, slot: "Mount" })({
  width: "100%",
  lineHeight: 0,
  "& iframe": {
    display: "block",
    margin: "0 auto",
    border: 0,
  },
});

export const Turnstile = ({
  siteKey,
  resetVersion = 0,
  onSuccess,
  onExpire,
  onError,
}: TurnstileProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const refreshRef = useRef<(() => void) | null>(null);
  const resetVersionRef = useRef(resetVersion);
  const lastTokenRef = useRef<string | null>(null);
  const [ready, setReady] = useState(false);
  const [waitingForApi, setWaitingForApi] = useState(false);
  const [status, setStatus] = useState<WidgetStatus>("loading");
  const [generation, setGeneration] = useState(0);
  const { mode, systemMode } = useColorScheme();
  const preferred = mode === "system" ? systemMode : mode;
  const desiredTheme = preferred === "dark" || preferred === "light" ? preferred : "auto";
  const [widgetTheme, setWidgetTheme] = useState<WidgetTheme | null>(null);

  const invalidate = useEffectEvent(() => onExpire?.());
  const fail = useEffectEvent(() => onError?.());
  const accept = useEffectEvent((token: string) => onSuccess(token));
  const readTheme = useEffectEvent(() => desiredTheme);

  useEffect(() => {
    if (!waitingForApi) return undefined;
    const deadline = performance.now() + API_READY_TIMEOUT_MS;
    const timer = window.setInterval(() => {
      if (typeof window.turnstile?.render === "function") {
        window.clearInterval(timer);
        setWidgetTheme(readTheme());
        setReady(true);
        setWaitingForApi(false);
      } else if (performance.now() >= deadline) {
        window.clearInterval(timer);
        setWaitingForApi(false);
        setStatus("error");
        fail();
      }
    }, API_READY_CHECK_MS);
    return () => { window.clearInterval(timer); };
  }, [waitingForApi]);

  useEffect(() => {
    const api = window.turnstile;
    const container = containerRef.current;
    if (!ready || !api || !container || !siteKey.trim()) return undefined;

    let active = true;
    let widgetId: string | undefined;
    const theme = widgetTheme ?? readTheme();
    const refresh = () => {
      if (!active || widgetId === undefined) return;
      setStatus("idle");
      const nextTheme = readTheme();
      if (nextTheme !== theme) {
        active = false;
        setWidgetTheme(nextTheme);
        setGeneration((value) => value + 1);
        return;
      }
      try {
        api.reset(widgetId);
      } catch {
        active = false;
        setGeneration((value) => value + 1);
      }
    };
    refreshRef.current = refresh;
    setStatus("idle");
    try {
      widgetId = api.render(container, {
        sitekey: siteKey,
        action: "auth_form",
        "refresh-expired": "never",
        "refresh-timeout": "auto",
        retry: "auto",
        theme,
        size: "flexible",
        "response-field": false,
        callback: (token: string) => {
          if (!active || !token || lastTokenRef.current === token) return;
          lastTokenRef.current = token;
          setStatus("success");
          accept(token);
        },
        "expired-callback": () => {
          if (!active) return;
          invalidate();
          refresh();
        },
        "error-callback": () => {
          if (!active) return;
          setStatus("error");
          fail();
        },
        "before-interactive-callback": () => {
          if (active) setStatus("interactive");
        },
        "after-interactive-callback": () => {
          if (active) setStatus((current) => current === "interactive" ? "idle" : current);
        },
      });
    } catch {
      queueMicrotask(() => {
        if (!active) return;
        setStatus("error");
        fail();
      });
    }

    return () => {
      active = false;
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
    if (status === "idle" && widgetTheme && widgetTheme !== desiredTheme) {
      refreshRef.current?.();
    }
  }, [status, widgetTheme, desiredTheme]);

  return (
    <Root status={status} data-status={status}>
      {siteKey.trim() && (
        <Script
          src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
          strategy="afterInteractive"
          onReady={() => {
            if (typeof window.turnstile?.render !== "function") {
              setWaitingForApi(true);
              return;
            }
            setWidgetTheme(desiredTheme);
            setReady(true);
          }}
          onError={() => {
            setStatus("error");
            onError?.();
          }}
        />
      )}
      <Viewport widgetTheme={widgetTheme ?? desiredTheme}>
        <Mount ref={containerRef} />
      </Viewport>
    </Root>
  );
};
