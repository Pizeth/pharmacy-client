export type WidgetTheme = "dark" | "light" | "auto";
export type WidgetStatus = "loading" | "idle" | "interactive" | "success" | "expired" | "error";
export type TurnstileError = "configuration" | "script" | "initialization" | "unsupported" | "widget";

export interface TurnstileRenderOptions {
  sitekey: string;
  action: "auth_form";
  "refresh-expired": "never";
  "refresh-timeout": "auto";
  retry: "auto";
  theme: WidgetTheme;
  size: "flexible";
  "response-field": false;
  callback: (token: string) => void;
  "expired-callback": () => void;
  "error-callback": () => void;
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
