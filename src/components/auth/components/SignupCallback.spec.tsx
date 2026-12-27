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

it("matches the pending account across tabs without accepting a different account", () => {
  rememberSignup(42);
  rememberSignup(44);
  sessionStorage.setItem("razeth.activationEmail", "other@example.org");
  try {
    expect(matchesSignup({ id: "42" })).toBe(true);
    expect(matchesSignup({ id: "43" })).toBe(false);
  } finally {
    clearSignup({ id: 42 });
    expect(matchesSignup({ id: 44 })).toBe(true);
    clearSignup({ id: 44 });
    sessionStorage.removeItem("razeth.activationEmail");
  }
});
