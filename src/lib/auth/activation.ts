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

const signupKey = "razeth.pendingSignup";

export function rememberSignup(userId: string | number) {
  try {
    localStorage.setItem(signupKey, JSON.stringify({ id: String(userId), expires: Date.now() + 86400000 }));
  } catch {
    // The original tab can still match the registration email.
  }
}

export function matchesSignup(user: { id?: string | number; email?: string }) {
  const email = readActivationEmail();
  if (email) return user.email?.trim().toLowerCase() === email.toLowerCase();
  try {
    const pending = JSON.parse(localStorage.getItem(signupKey) ?? "null");
    return pending?.expires > Date.now() && pending.id === String(user.id);
  } catch {
    return false;
  }
}

export function clearSignup() {
  sessionStorage.removeItem("razeth.activationEmail");
  localStorage.removeItem(signupKey);
}

export function signupCallback() {
  return new URL("/activate?flow=signup", window.location.origin).href;
}
