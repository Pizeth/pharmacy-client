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

export function signupCallback() {
  return new URL("/activate?flow=signup", window.location.origin).href;
}
