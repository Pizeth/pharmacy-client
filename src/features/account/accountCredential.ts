import { API_URL, TOKEN_KEY } from "@/types/constants";

export async function resolveAccountCredential(userId: string | number, signal: AbortSignal) {
  // Older tabs stored the JWT plugin's access token in the session bearer slot.
  // Recover the active cookie session before pinning the mutation to this user.
  const stored = sessionStorage.getItem(TOKEN_KEY);
  const token = stored?.split(".").length === 3 ? null : stored;
  const response = await fetch(new URL("/api/auth/get-session", API_URL), {
    credentials: token ? "omit" : "include",
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    cache: "no-store", redirect: "error", signal,
  });
  const session: { user?: { id?: string | number }; session?: { token?: string } } | null =
        response.ok ? await response.json().catch(() => {
      throw new Error("Could not verify your session. Please try again.");
    }) : null;
  if (!response.ok && response.status !== 401 && response.status !== 403) {
    throw new Error("Could not verify your session. Please try again.");
  }
  const verifiedToken = token || session?.session?.token;
  if (String(session?.user?.id) !== String(userId) || !verifiedToken) {
    throw new Error("Your session changed. Sign in again to continue.");
  }
  return verifiedToken;
}
