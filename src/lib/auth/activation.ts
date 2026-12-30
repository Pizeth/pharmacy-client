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
  try {
    const request = new URL(url).searchParams.get("request");
    return request ? `${prefix}${request}` : "";
  } catch {
    return "";
  }
};
const completedKey = (key: string) => `${key}:completed`;

function readPendingValue(record: string | null) {
  if (!record) return null;
  const separator = record.indexOf(":");
  const expires = Number(record.slice(0, separator));
  if (separator < 1 || !Number.isFinite(expires) || expires <= Date.now()) return null;
  return record.slice(separator + 1);
}

function prunePendingSignups(storage: Storage) {
  for (const key of Object.keys(storage)) {
    if (key.startsWith(prefix) && !readPendingValue(storage.getItem(key))) storage.removeItem(key);
  }
}

export async function rememberSignup(callback: string, userId: string | number | undefined, email?: string) {
  const key = signupKey(callback);
  if (!key) return;
  const expires = Date.now() + 24 * 60 * 60 * 1000;
  if (email) {
    try {
      prunePendingSignups(sessionStorage);
      sessionStorage.setItem(key, `${expires}:${email.trim().toLowerCase()}`);
    } catch {
      // Cross-tab matching can still use local storage.
    }
  }
  try {
    prunePendingSignups(localStorage);
    if (userId != null) localStorage.setItem(key, `${expires}:${userId}`);
    else if (email) {
      const digest = await emailDigest(email);
      localStorage.setItem(key, `${expires}:email:${digest}`);
    }
  } catch {
    // Storage can be unavailable in private browsing.
  }
}

async function emailDigest(email: string) {
  const bytes = new TextEncoder().encode(email.trim().toLowerCase());
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function matchesSignup(user: { id?: string | number; email?: string }, callback = window.location.href) {
  const key = signupKey(callback);
  if (!key) {
    const email = readActivationEmail();
    return Boolean(email && user.email?.trim().toLowerCase() === email.toLowerCase());
  }
  let pending: string | null = null;
  try {
    pending = localStorage.getItem(key);
  } catch {
    // The initiating tab may still have access to session storage.
  }
  try {
    const isCompleted = () => {
      try {
        return Boolean(readPendingValue(localStorage.getItem(completedKey(key))));
      } catch {
        return false;
      }
    };
    let completedRecord: string | null = null;
    try {
      completedRecord = localStorage.getItem(completedKey(key));
    } catch {
      // Continue with session storage when local storage is blocked.
    }
    const completed = readPendingValue(completedRecord);
    if (completed) return false;
    const value = readPendingValue(pending);
    if (value) {
      if (value.startsWith("email:")) {
        try {
          if (user.email) {
            const matches = value.slice(6) === await emailDigest(user.email);
            let latestPending: string | null;
            try {
              latestPending = localStorage.getItem(key);
            } catch {
              // Fail closed rather than accepting a cached record when storage becomes unreadable.
              return false;
            }
            return matches && readPendingValue(latestPending) === value && !isCompleted();
          }
        } catch {
          // Fall back to the initiating tab when Web Crypto is unavailable.
        }
      }
      else return user.id != null && value === String(user.id);
    }
    const tab = readPendingValue(sessionStorage.getItem(key));
    return Boolean(tab && tab === user.email?.trim().toLowerCase());
  } catch {
    return false;
  }
}

export function clearSignup(user: { email?: string }, callback = window.location.href) {
  const key = signupKey(callback);
  try {
    if (key) {
      localStorage.removeItem(key);
      localStorage.setItem(completedKey(key), `${Date.now() + 24 * 60 * 60 * 1000}:done`);
    }
  } catch {
    // Tab storage can still be cleared independently.
  }
  try {
    if (key) sessionStorage.removeItem(key);
    if (readActivationEmail().toLowerCase() === user.email?.trim().toLowerCase()) {
      sessionStorage.removeItem("razeth.activationEmail");
    }
  } catch {
    // A verified cookie remains usable when storage is blocked.
  }
}

export function signupCallback() {
  const url = new URL("/activate?flow=signup", window.location.origin);
  url.searchParams.set("request", crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint8Array(16))).join("-"));
  return url.href;
}
