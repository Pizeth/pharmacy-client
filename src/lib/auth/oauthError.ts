import { createLoginRedirect, normalizeInternalRedirectTarget } from "./redirectTarget";

/** Keep OAuth failures in the initiating application and preserve a safe retry destination. */
export function createOAuthErrorCallback(origin: string, destination: string): string {
  const url = new URL("/auth/error", origin);
  url.searchParams.set("callbackUrl", normalizeInternalRedirectTarget(destination));
  return url.toString();
}

export function createOAuthErrorLoginRedirect(destination?: string, error?: string): string {
  const reason = error === "account_not_linked" || error === "signup_disabled" ? "not-linked" : "1";
  return `${createLoginRedirect(destination ?? "/")}&authError=${reason}`;
}
