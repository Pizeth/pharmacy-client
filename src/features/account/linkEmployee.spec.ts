import { linkEmployee } from "./linkEmployee";

const originalFetch = globalThis.fetch;
const request = jest.fn();
beforeEach(() => {
  globalThis.fetch = request.mockReset();
  sessionStorage.clear();
  request.mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({
    user: { id: 42 }, session: { token: "test-session" },
  }) });
});
afterEach(() => { globalThis.fetch = originalFetch; });

it("explains when request cancellation is unavailable", async () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "AbortController");
  Object.defineProperty(globalThis, "AbortController", { configurable: true, value: undefined });
  try {
    await expect(linkEmployee(42, "0123456789", "0123456789abcdef0123456789abcdef"))
      .rejects.toThrow("supports request cancellation");
    expect(request).not.toHaveBeenCalled();
  } finally {
    if (descriptor) Object.defineProperty(globalThis, "AbortController", descriptor);
    else Reflect.deleteProperty(globalThis, "AbortController");
  }
});

it("recovers a cookie session after reload and submits the exact officer ID", async () => {
  request.mockResolvedValueOnce({ ok: true });
  await linkEmployee(42, "0123456789", "0123456789abcdef0123456789abcdef");
  expect(request.mock.calls[0][1].credentials).toBe("include");
  const [url, init] = request.mock.calls[1];
  expect(url.pathname).toBe("/api/account/link-employee");
  expect(init).toMatchObject({ method: "POST", credentials: "omit",
    headers: { Authorization: "Bearer test-session" }, body: '{"officialId":"0123456789","activationCode":"0123456789abcdef0123456789abcdef"}' });
});

it("uses the cookie session when browser storage is blocked", async () => {
  const storage = jest.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new DOMException("Blocked", "SecurityError");
  });
  try {
    request.mockResolvedValueOnce({ ok: true });
    await linkEmployee(42, "0123456789", "0123456789abcdef0123456789abcdef");
    expect(request.mock.calls[0][1].credentials).toBe("include");
    expect(request.mock.calls[1][1].headers.Authorization).toBe("Bearer test-session");
  } finally {
    storage.mockRestore();
  }
});

it("does not claim a profile after an account change", async () => {
  await expect(linkEmployee(43, "0123456789", "0123456789abcdef0123456789abcdef")).rejects.toThrow("session changed");
  expect(request).toHaveBeenCalledTimes(1);
});

it.each([[401, "session expired"], [409, "already linked"], [500, "HTTP 500"]] as const)(
  "explains HTTP %i", async (status, message) => {
    request.mockResolvedValueOnce({ ok: false, status });
    await expect(linkEmployee(42, "0123456789", "0123456789abcdef0123456789abcdef")).rejects.toThrow(message);
  },
);

it("uses the verified cookie session when a previous tab stored a JWT", async () => {
  sessionStorage.setItem("razeth_token", "header.payload.signature");
  request.mockReset();
  request.mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(null) });
  request.mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({
    user: { id: 42 }, session: { token: "test-session" },
  }) });
  request.mockResolvedValueOnce({ ok: true });
  await linkEmployee(42, "0123456789", "0123456789abcdef0123456789abcdef");
  expect(request.mock.calls[0][1].credentials).toBe("omit");
  expect(request.mock.calls[1][1].credentials).toBe("include");
  expect(request.mock.calls[2][1].headers.Authorization).toBe("Bearer test-session");
});
