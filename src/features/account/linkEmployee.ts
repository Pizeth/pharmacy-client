import { API_URL } from "@/types/constants";
import { resolveAccountCredential } from "./accountCredential";

export async function linkEmployee(userId: string | number, officialId: string, activationCode: string) {
  if (typeof AbortController === "undefined") {
    throw new Error("Linking your officer ID requires a browser that supports request cancellation.");
  }
  const controller = new AbortController();
  const signal = controller.signal;
  const timeout = setTimeout(() => { controller.abort(); }, 30_000);
  try {
    const token = await resolveAccountCredential(userId, signal);
    const response = await fetch(new URL("/api/account/link-employee", API_URL), {
      method: "POST", credentials: "omit", redirect: "error", signal,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ officialId, activationCode }),
    });
    if (response.ok) return;
    switch (response.status) {
      case 401: throw new Error("Your session expired. Sign in again to link your officer ID.");
      case 403: throw new Error("Check your activation code, its expiry and your verified account status.");
      case 404: throw new Error("The account or officer record could not be found.");
      case 409: throw new Error("This officer ID is already linked. Sign in with the original account.");
      case 429: throw new Error("Too many attempts. Please wait before trying again.");
      default: throw new Error(`Could not link your officer ID (HTTP ${response.status}). Please try again.`);
    }
  } catch (error) {
    if (error instanceof Error && error.constructor === Error) throw error;
    throw new Error("Could not confirm the link. Refresh to check your account before trying again.", { cause: error });
  } finally {
    clearTimeout(timeout);
  }
}
