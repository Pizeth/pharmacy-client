import { z } from "zod";

export function activationEmail(value: string) {
  const email = value.trim();
  return email.length <= 254 && z.email().safeParse(email).success &&
    !email.toLowerCase().endsWith("@telegram.placeholder.invalid") ? email : "";
}

export function activationPath(identifier: string) {
  const email = activationEmail(identifier);
  return email ? `/activate?email=${encodeURIComponent(email)}` : "/activate";
}

export function signupCallback() {
  return new URL("/activate?flow=signup", window.location.origin).href;
}
