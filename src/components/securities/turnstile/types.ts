export type WidgetTheme = "dark" | "light" | "auto";
export type WidgetStatus = "loading" | "idle" | "interactive" | "success" | "expired" | "error";
export type TurnstileError = "configuration" | "script" | "initialization" | "unsupported" | "widget";

export interface TurnstileRenderOptions {
  sitekey: string;
  action: "auth_form";
  "refresh-expired": "never";
  "refresh-timeout": "manual";
  retry: "never";
  theme: WidgetTheme;
  size: "flexible";
  "response-field": false;
  callback: (token: string) => void;
  "expired-callback": () => void;
  "timeout-callback": () => void;
  "error-callback": () => boolean;
  "unsupported-callback": () => void;
  "before-interactive-callback": () => void;
  "after-interactive-callback": () => void;
}

declare global {
  interface Window {
    turnstile?: {
      render: (container: HTMLElement, options: TurnstileRenderOptions) => string;
      remove: (widgetId: string) => void;
    };
  }
}
