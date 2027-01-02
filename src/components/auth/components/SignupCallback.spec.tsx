import { TextEncoder } from "node:util";
import { webcrypto } from "node:crypto";
import { clearSignup, matchesSignup, rememberSignup } from "@/lib/auth/activation";
import { act, render, screen } from "@testing-library/react";
import { TOKEN_KEY } from "@/types/constants";
import { SignupCallback } from "./SignupCallback";

jest.mock("@/components/layouts/ResourcePage", () => ({
  ResourcePage: ({ children }: React.PropsWithChildren) => children,
}));

it.each([null, { user: { emailVerified: true, email: "other@example.org" } }])("rejects an unrelated session %j", async session => {
  jest.useFakeTimers();
  const originalFetch = globalThis.fetch;
  const request = jest.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve(session) });
  globalThis.fetch = request;
  sessionStorage.setItem("razeth.activationEmail", "signup@example.org");
  sessionStorage.setItem(TOKEN_KEY, "existing-session");
  try {
    render(<SignupCallback />);
    await act(async () => { await jest.advanceTimersByTimeAsync(2250); });
    expect(request).toHaveBeenCalledTimes(3);
    expect(request).toHaveBeenCalledWith(expect.any(URL), expect.objectContaining({ credentials: "include" }));
    expect(sessionStorage.getItem(TOKEN_KEY)).toBe("existing-session");
    expect(screen.getByRole("link", { name: "Sign in to continue" })).toBeInTheDocument();
  } finally {
    sessionStorage.removeItem("razeth.activationEmail");
    sessionStorage.removeItem(TOKEN_KEY);
    globalThis.fetch = originalFetch;
    jest.useRealTimers();
  }
});

it("cancels a pending retry when session checking times out", async () => {
  jest.useFakeTimers();
  const originalFetch = globalThis.fetch;
  const request = jest.fn(() => new Promise(resolve => {
    setTimeout(() => { resolve({ ok: true, json: () => Promise.resolve(null) }); }, 9500);
  }));
  globalThis.fetch = request as typeof fetch;
  try {
    render(<SignupCallback />);
    await act(async () => { await jest.advanceTimersByTimeAsync(10000); });
    expect(request).toHaveBeenCalledTimes(1);
    await act(async () => { await jest.advanceTimersByTimeAsync(1000); });
    expect(request).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("link", { name: "Sign in to continue" })).toBeInTheDocument();
  } finally {
    globalThis.fetch = originalFetch;
    jest.useRealTimers();
  }
});

it("matches the pending account across tabs without accepting a different account", async () => {
  const first = "https://example.org/activate?request=first";
  const second = "https://example.org/activate?request=second";
  await rememberSignup(first, 42);
  await rememberSignup(second, 44);
  try {
    expect(await matchesSignup({ id: "42" }, first)).toBe(true);
    expect(await matchesSignup({ id: "44" }, first)).toBe(false);
    clearSignup({}, first);
    expect(await matchesSignup({ id: "44" }, second)).toBe(true);
  } finally {
    clearSignup({}, first);
    clearSignup({}, second);
  }
});

it("matches a resent link in a fresh tab only for the intended mailbox", async () => {
  const callback = "https://example.org/activate?request=resend";
  const original = Object.getOwnPropertyDescriptor(crypto, "subtle");
  const encoder = Object.getOwnPropertyDescriptor(globalThis, "TextEncoder");
  Object.defineProperty(globalThis, "TextEncoder", { configurable: true, value: TextEncoder });
  Object.defineProperty(crypto, "subtle", { configurable: true, value: webcrypto.subtle });
  try {
    await rememberSignup(callback, undefined, "signup@example.org");
    sessionStorage.removeItem("razeth.pendingSignup:resend");
    expect(await matchesSignup({ email: "Signup@example.org" }, callback)).toBe(true);
    expect(await matchesSignup({ email: "other@example.org" }, callback)).toBe(false);
  } finally {
    clearSignup({}, callback);
    if (encoder) Object.defineProperty(globalThis, "TextEncoder", encoder);
    else Reflect.deleteProperty(globalThis, "TextEncoder");
    if (original) Object.defineProperty(crypto, "subtle", original);
    else Reflect.deleteProperty(crypto, "subtle");
  }
});

it.each(["invalid:42", "Infinity:42", "42"])("rejects malformed pending records %s", async value => {
  const callback = "https://example.org/activate?request=malformed";
  localStorage.setItem("razeth.pendingSignup:malformed", value);
  try {
    expect(await matchesSignup({ id: 42 }, callback)).toBe(false);
    localStorage.removeItem("razeth.pendingSignup:malformed");
    sessionStorage.setItem("razeth.pendingSignup:malformed", value);
    expect(await matchesSignup({ email: "42" }, callback)).toBe(false);
  } finally {
    clearSignup({}, callback);
  }
});

it("falls back to the initiating tab when local storage has an expired record", async () => {
  const callback = "https://example.org/activate?request=stale-local";
  localStorage.setItem("razeth.pendingSignup:stale-local", "invalid:stale");
  sessionStorage.setItem("razeth.pendingSignup:stale-local", `${Date.now() + 60000}:signup@example.org`);
  try {
    expect(await matchesSignup({ email: "signup@example.org" }, callback)).toBe(true);
  } finally {
    clearSignup({}, callback);
  }
});

it("uses the requesting tab when local storage is blocked", async () => {
  const callback = "https://example.org/activate?request=blocked";
  const storage = jest.spyOn(Storage.prototype, "getItem").mockImplementation(function (this: Storage, key) {
    if (this === localStorage) throw new DOMException("Blocked", "SecurityError");
    return key === "razeth.pendingSignup:blocked" ? `${Date.now() + 60000}:signup@example.org` : null;
  });
  try {
    expect(await matchesSignup({ email: "signup@example.org" }, callback)).toBe(true);
    expect(await matchesSignup({ email: "other@example.org" }, callback)).toBe(false);
  } finally {
    storage.mockRestore();
  }
});

it("rejects malformed callback URLs without throwing", async () => {
  await expect(rememberSignup("/activate?request=relative", 42)).resolves.toBeUndefined();
  await expect(matchesSignup({ id: 42 }, "not a URL")).resolves.toBe(false);
  expect(() => { clearSignup({}, "not a URL"); }).not.toThrow();
});

it("checks the cookie session even without AbortController", async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "AbortController");
  const originalFetch = globalThis.fetch;
  const request = jest.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve(null) });
  globalThis.fetch = request;
  Object.defineProperty(globalThis, "AbortController", { configurable: true, value: undefined });
  try {
    render(<SignupCallback />);
    await act(async () => { await request.mock.results[0].value; });
    expect(request).toHaveBeenCalledWith(expect.any(URL), expect.objectContaining({ credentials: "include" }));
  } finally {
    globalThis.fetch = originalFetch;
    if (original) Object.defineProperty(globalThis, "AbortController", original);
    else Reflect.deleteProperty(globalThis, "AbortController");
  }
});
