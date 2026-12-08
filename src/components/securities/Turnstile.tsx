"use client";

import type { TurnstileProps } from "@/interfaces/cloudflare.interface";
import { useThemeProps } from "@mui/material/styles";
import Button from "@mui/material/Button";
import Script from "next/script";
import { useId } from "react";
import { Feedback, Mount, Root, Viewport } from "./turnstile/styles";
import { useTurnstile } from "./turnstile/useTurnstile";
import type { TurnstileError } from "./turnstile/types";

function errorMessage(error: TurnstileError): string {
  switch (error) {
    case "configuration": return "Human verification is unavailable. Contact support.";
    case "script": return "Human verification could not load.";
    case "initialization": return "Human verification took too long to start.";
    case "unsupported": return "This browser does not support human verification.";
    case "widget": return "Human verification encountered an error.";
  }
}

/** Displays the Cloudflare widget. The caller owns the available submission token. */
export const Turnstile = (inProps: TurnstileProps) => {
  const props = useThemeProps({ props: inProps, name: "RazethTurnstile" });
  const scriptId = useId();
  const { containerRef, status, widgetTheme, scriptReady, scriptError, error, retry, fading } = useTurnstile(props);

  return (
    <Root status={error ? "error" : status} data-status={error ? "error" : status}>
      {props.siteKey.trim() ? (
        <Script
          id={scriptId}
          src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
          strategy="afterInteractive"
          onReady={scriptReady}
          onLoad={scriptReady}
          onError={scriptError}
        />
      ) : null}
      <Viewport widgetTheme={widgetTheme} fading={fading} fadeDuration={props.fadeDuration ?? 150}>
        <Mount ref={containerRef} />
      </Viewport>
      {error ? (
        <Feedback role="status">
          <span>{errorMessage(error)}</span>
          {error !== "configuration" && error !== "unsupported" ? (
            <Button type="button" size="small" onClick={retry}>
              {error === "script" ? "Reload page" : "Retry verification"}
            </Button>
          ) : null}
        </Feedback>
      ) : null}
    </Root>
  );
};
