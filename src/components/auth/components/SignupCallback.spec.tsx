import { act, render, screen } from "@testing-library/react";
import { TOKEN_KEY } from "@/types/constants";
import { SignupCallback } from "./SignupCallback";

jest.mock("@/components/layouts/ResourcePage", () => ({
  ResourcePage: ({ children }: React.PropsWithChildren) => children,
}));

it("retries an unverified cookie session without discarding the existing bearer", async () => {
  jest.useFakeTimers();
  const originalFetch = globalThis.fetch;
  const request = jest.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve(null) });
  globalThis.fetch = request;
  sessionStorage.setItem(TOKEN_KEY, "existing-session");
  try {
    render(<SignupCallback />);
    await act(async () => { await jest.advanceTimersByTimeAsync(2250); });
    expect(request).toHaveBeenCalledTimes(3);
    expect(request).toHaveBeenCalledWith(expect.any(URL), expect.objectContaining({ credentials: "include" }));
    expect(sessionStorage.getItem(TOKEN_KEY)).toBe("existing-session");
    expect(screen.getByRole("link", { name: "Sign in to continue" })).toBeInTheDocument();
  } finally {
    sessionStorage.removeItem(TOKEN_KEY);
    globalThis.fetch = originalFetch;
    jest.useRealTimers();
  }
});
