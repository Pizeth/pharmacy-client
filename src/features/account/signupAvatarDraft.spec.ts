import { clearSignupAvatar, readSignupAvatar, storeSignupAvatar } from "./signupAvatarDraft";

const decode = jest.fn();
const original = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "decode");
beforeEach(() => {
  localStorage.clear();
  decode.mockReset().mockResolvedValue(null);
  Object.defineProperty(HTMLImageElement.prototype, "decode", { configurable: true, value: decode });
});
afterEach(() => {
  if (original) Object.defineProperty(HTMLImageElement.prototype, "decode", original);
  else Reflect.deleteProperty(HTMLImageElement.prototype, "decode");
});

it("retains an uploaded registration avatar only for the created account", async () => {
  const file = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 0, 1, 0, 0, 0, 1])], "avatar.png", { type: "image/png" });
  expect(await storeSignupAvatar("42", file)).toBe(true);
  expect(await readSignupAvatar("43")).toBeNull();
  expect(await readSignupAvatar("42")).toMatchObject({ type: "image/png", size: file.size });
  clearSignupAvatar("43");
  expect(await readSignupAvatar("42")).not.toBeNull();
  clearSignupAvatar("42");
  expect(await readSignupAvatar("42")).toBeNull();
});

it("rejects unsupported files and expires stored drafts", async () => {
  expect(await storeSignupAvatar("42", new File(["text"], "avatar.txt", { type: "text/plain" }))).toBe(false);
  const clock = jest.spyOn(Date, "now").mockReturnValue(0);
  try {
    expect(await storeSignupAvatar("42", new File([new Uint8Array([0x52, 0x49, 0x46, 0x46, 8, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0, 0, 0, 0])], "avatar.webp", { type: "image/webp" }))).toBe(true);
    clock.mockReturnValue(24 * 60 * 60 * 1000);
    expect(await readSignupAvatar("42")).toBeNull();
  } finally {
    clock.mockRestore();
  }
});
it("keeps pending uploads separate across accounts", async () => {
  const file = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 0, 1, 0, 0, 0, 1])], "avatar.png", { type: "image/png" });
  await storeSignupAvatar("42", file);
  await storeSignupAvatar("43", file);
  clearSignupAvatar("43");
  expect(await readSignupAvatar("42")).toMatchObject({ size: file.size });
  expect(await readSignupAvatar("43")).toBeNull();
});

it.each(["null", "42", "[]", "not-json"])("clears a malformed pending draft %s", raw => {
  localStorage.setItem("razeth.signupAvatar:42", raw);
  expect(() => { clearSignupAvatar("42"); }).not.toThrow();
  expect(localStorage.getItem("razeth.signupAvatar:42")).toBeNull();
});

it("removes a null draft when reading it", async () => {
  localStorage.setItem("razeth.signupAvatar:42", "null");
  expect(await readSignupAvatar("42")).toBeNull();
  expect(localStorage.getItem("razeth.signupAvatar:42")).toBeNull();
});

it.each(["invalid", "data:image/png;base64,==="])("removes corrupt avatar data %s", async data => {
  const key = "razeth.signupAvatar:42";
  localStorage.setItem(key, JSON.stringify({ userId: "42", expires: Date.now() + 60000, data }));
  expect(await readSignupAvatar("42")).toBeNull();
  expect(localStorage.getItem(key)).toBeNull();
});

it("rejects undecodable images on both storage and restoration", async () => {
  const file = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1])], "avatar.png", { type: "image/png" });
  const key = "razeth.signupAvatar:42";
  expect(await storeSignupAvatar("42", file)).toBe(true);
  decode.mockRejectedValue(new Error("Invalid image"));
  expect(await readSignupAvatar("42")).toBeNull();
  expect(localStorage.getItem(key)).toBeNull();
  expect(await storeSignupAvatar("42", file)).toBe(false);
});
