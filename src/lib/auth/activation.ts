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

const signupKey = (id: string | number) => `razeth.pendingSignup:${id}`;

export function rememberSignup(userId: string | number) {
  try {
    localStorage.setItem(signupKey(userId), JSON.stringify({ id: String(userId), expires: Date.now() + 86400000 }));
  } catch {
    // The original tab can still match the registration email.
  }
}

export function matchesSignup(user: { id?: string | number; email?: string }) {
  const email = readActivationEmail();
  if (email && user.email?.trim().toLowerCase() === email.toLowerCase()) return true;
  if (user.id == null) return false;
  try {
    const pending = JSON.parse(localStorage.getItem(signupKey(user.id)) ?? "null");
    return pending?.expires > Date.now() && pending.id === String(user.id);
  } catch {
    return false;
  }
}

export function clearSignup(user: { id?: string | number; email?: string }) {
  if (readActivationEmail().toLowerCase() === user.email?.trim().toLowerCase()) {
    sessionStorage.removeItem("razeth.activationEmail");
  }
  if (user.id != null) localStorage.removeItem(signupKey(user.id));
}

export function signupCallback() {
  return new URL("/activate?flow=signup", window.location.origin).href;
}
