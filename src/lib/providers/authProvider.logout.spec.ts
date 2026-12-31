import { authProvider } from "./authProvider";
import { authClient } from "@/lib/auth-client";
import { clearAuthCookies, clearAxiosAuth, setupAxiosAuth } from "./dataProvider";
import { TOKEN_KEY } from "@/types/constants";

jest.mock("@/lib/auth-client", () => ({ authClient: {
  getSession: jest.fn(), signOut: jest.fn(), signUp: { email: jest.fn() },
  signIn: { username: jest.fn(), email: jest.fn() },
} }));
jest.mock("./dataProvider", () => ({
  clearAuthCookies: jest.fn(), clearAxiosAuth: jest.fn(), setupAxiosAuth: jest.fn(),
}));

beforeEach(() => {
  jest.clearAllMocks();
  sessionStorage.clear();
});
afterEach(() => window.history.replaceState({}, "", "/"));

it("keeps the session when a resource denies access", async () => {
  const error = { statusCode: 403, message: "Forbidden" };
  expect(await authProvider.onError(error)).toEqual({ error });
});

it("redirects to login when the API rejects authentication", async () => {
  expect(await authProvider.onError({ statusCode: 401, message: "Unauthorized" })).toEqual({
    logout: true,
    redirectTo: "/login",
  });
});

it("returns to the original route after logout and a subsequent login", async () => {
  window.history.replaceState({}, "", "/admin/i18n?category=auth&page=2#translations");
  sessionStorage.setItem(TOKEN_KEY, "test-token");
  jest.mocked(authClient.signOut).mockResolvedValue({ data: { success: true }, error: null });
  const result = await authProvider.logout!({});
  expect(result).toEqual({ success: true, redirectTo: "/login?callbackUrl=%2Fadmin%2Fi18n%3Fcategory%3Dauth%26page%3D2%23translations" });
  expect(sessionStorage.getItem(TOKEN_KEY)).toBeNull();
  expect(clearAuthCookies).toHaveBeenCalledTimes(1);
  expect(clearAxiosAuth).toHaveBeenCalledTimes(1);

  window.history.replaceState({}, "", result.redirectTo!);
  jest.mocked(authClient.signIn.username).mockResolvedValue({ data: { token: "new-token", user: {} }, error: null } as Awaited<ReturnType<typeof authClient.signIn.username>>);
  const login = await authProvider.login!({ identifier: "member", password: "test-password" });
  expect(login.redirectTo).toBe("/admin/i18n?category=auth&page=2#translations");
  expect(authClient.signIn.username).toHaveBeenCalledWith(expect.objectContaining({ callbackURL: new URL("/admin/i18n?category=auth&page=2#translations", window.location.origin).href }));
});

it("captures the destination before sign-out can change the browser route", async () => {
  window.history.replaceState({}, "", "/hrd/documents?category=law");
  jest.mocked(authClient.signOut).mockImplementation(async () => {
    window.history.replaceState({}, "", "/login");
    return { data: { success: true }, error: null };
  });
  expect(await authProvider.logout!({})).toEqual({ success: true, redirectTo: "/login?callbackUrl=%2Fhrd%2Fdocuments%3Fcategory%3Dlaw" });
});

it("keeps the user signed in when sign-out fails", async () => {
  sessionStorage.setItem(TOKEN_KEY, "test-token");
  jest.mocked(authClient.signOut).mockResolvedValue({ data: null, error: { message: "Unavailable", status: 503, statusText: "Unavailable" } });
  const result = await authProvider.logout!({});
  expect(result.success).toBe(false);
  expect(result.redirectTo).toBeUndefined();
  expect(sessionStorage.getItem(TOKEN_KEY)).toBe("test-token");
  expect(clearAuthCookies).not.toHaveBeenCalled();
  expect(clearAxiosAuth).not.toHaveBeenCalled();
});

it("redirects signup to activation and sends an absolute onboarding callback", async () => {
  const email = "new+member@example.org";
  (authClient.signUp.email as jest.Mock).mockResolvedValueOnce({ data: { user: { id: "1", name: "Member" } } });
  if (!authProvider.register) throw new Error("Registration is unavailable.");
  const result = await authProvider.register({ email, image: "https://example.org/avatar.png" });
  expect(result.redirectTo).toBe("/activate");
  expect(authClient.signUp.email).toHaveBeenCalledWith(expect.objectContaining({
    image: "https://example.org/avatar.png", callbackURL: expect.stringContaining(`${window.location.origin}/activate?flow=signup&request=`),
  }));
});

it.each(["blocked", "empty"])("uses the response token when session storage is %s", async state => {
  jest.mocked(authClient.signIn.username).mockResolvedValue({ data: { token: "new-token", user: {} }, error: null } as Awaited<ReturnType<typeof authClient.signIn.username>>);
  const storage = jest.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    if (state === "blocked") throw new DOMException("Blocked", "SecurityError");
    return null;
  });
  try {
    const login = await authProvider.login({ identifier: "member", password: crypto.randomUUID() });
    expect(login.success).toBe(true);
    expect(setupAxiosAuth).toHaveBeenCalledWith("new-token");
  } finally {
    storage.mockRestore();
  }
});

it("distinguishes a transient identity failure from a signed-out session", async () => {
  const request = jest.mocked(authClient.getSession);
  const error = { message: "Service unavailable", status: 503, statusText: "Unavailable" };
  request.mockResolvedValueOnce({ data: null, error });
  await expect(authProvider.getIdentity?.()).rejects.toBe(error);
  request.mockResolvedValueOnce({ data: null, error: null });
  await expect(authProvider.getIdentity?.()).resolves.toBeNull();
});
