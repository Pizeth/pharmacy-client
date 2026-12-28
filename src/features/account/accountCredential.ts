import { API_URL, TOKEN_KEY } from "@/types/constants";

type AccountSession = { user?: { id?: string | number }; session?: { token?: string } };

async function readSession(signal: AbortSignal, token?: string): Promise<AccountSession | null> {
  const response = await fetch(new URL("/api/auth/get-session", API_URL), {
    credentials: token ? "omit" : "include",
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    cache: "no-store", redirect: "error", signal,
  });
  if (response.status === 401 || response.status === 403) return null;
  if (!response.ok) throw new Error("Could not verify your session. Please try again.");
  return response.json().catch(() => {
    throw new Error("Could not verify your session. Please try again.");
  });
}

export async function resolveAccountCredential(userId: string | number, signal: AbortSignal) {
  let stored: string | null = null;
  try {
    stored = sessionStorage.getItem(TOKEN_KEY);
  } catch {
    // Browser privacy settings can block storage while allowing session cookies.
  }
  // Older tabs may hold a JWT. Let the server validate the bearer before using a cookie.
  const bearer = stored ? await readSession(signal, stored) : null;
  const bearerSession = bearer?.user ? bearer : null;
  const session = bearerSession ?? await readSession(signal);
  const verifiedToken = bearerSession ? stored : session?.session?.token;
  if (session?.user?.id == null || String(userId).trim() === "" || String(session.user.id) !== String(userId) || !verifiedToken) {
    throw new Error("Your session changed. Sign in again to continue.");
  }
  return verifiedToken;
}
