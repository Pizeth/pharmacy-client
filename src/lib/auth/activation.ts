import { z } from "zod";

export function activationEmail(value: string) {
  const email = value.trim();
  return email.length <= 254 && z.email().safeParse(email).success &&
    !email.toLowerCase().endsWith("@telegram.placeholder.invalid") ? email : "";
}

export function activationPath(identifier: string) {
  const email = activationEmail(identifier);
  try {
    if (email) sessionStorage.setItem("razeth.activationEmail", email);
    else sessionStorage.removeItem("razeth.activationEmail");
  } catch {
    // The form can still accept an address when storage is blocked.
  }
  return "/activate";
}

export function readActivationEmail() {
  try {
    return activationEmail(sessionStorage.getItem("razeth.activationEmail") ?? "");
  } catch {
    return "";
  }
}

const prefix = "razeth.pendingSignup:";
const signupKey = (url: string) => {
  const request = new URL(url).searchParams.get("request");
  return request ? `${prefix}${request}` : "";
};

export function rememberSignup(callback: string, userId: string | number) {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(prefix) && Number(localStorage.getItem(key)?.split(":")[0]) <= Date.now()) {
        localStorage.removeItem(key);
      }
    }
    const expires = Date.now() + 24 * 60 * 60 * 1000;
    localStorage.setItem(signupKey(callback), `${expires}:${userId}`);
  } catch {
    // Storage can be unavailable in private browsing.
  }
}

export function matchesSignup(user: { id?: string | number; email?: string }, callback = window.location.href) {
  const key = signupKey(callback);
  if (!key) {
    const email = readActivationEmail();
    return Boolean(email && user.email?.trim().toLowerCase() === email.toLowerCase());
  }
  try {
    const pending = localStorage.getItem(key);
    if (!pending || user.id == null) return false;
    const separator = pending.indexOf(":");
    return Number(pending.slice(0, separator)) > Date.now() && pending.slice(separator + 1) === String(user.id);
  } catch {
    return false;
  }
}

export function clearSignup(user: { email?: string }, callback = window.location.href) {
  try {
    const key = signupKey(callback);
    if (key) localStorage.removeItem(key);
    if (readActivationEmail().toLowerCase() === user.email?.trim().toLowerCase()) {
      sessionStorage.removeItem("razeth.activationEmail");
    }
  } catch {
    // A verified cookie remains usable when storage is blocked.
  }
}

export function signupCallback(newRegistration = false) {
  const url = new URL("/activate?flow=signup", window.location.origin);
  if (newRegistration) url.searchParams.set("request", crypto.randomUUID());
  return url.href;
}
