import { clearSignupAvatar, readSignupAvatar, storeSignupAvatar } from "./signupAvatarDraft";

import { decodeDraft } from "./avatarImage";

jest.mock("./avatarImage", () => ({
  ...jest.requireActual("./avatarImage"),
  decodeDraft: jest.fn(),
}));

const decode = jest.mocked(decodeDraft);
const validPng = () => Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="), char => char.charCodeAt(0));
beforeEach(() => {
  localStorage.clear();
  decode.mockReset().mockImplementation(() => Promise.resolve());
});

it("retains an uploaded registration avatar only for the created account", async () => {
  const file = new File([validPng()], "avatar.png", { type: "image/png" });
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
    expect(await storeSignupAvatar("42", new File([validPng()], "avatar.png", { type: "image/png" }))).toBe(true);
    expect(await readSignupAvatar("42")).not.toBeNull();
    clock.mockReturnValue(24 * 60 * 60 * 1000);
    expect(await readSignupAvatar("42")).toBeNull();
  } finally {
    clock.mockRestore();
  }
});
it("keeps pending uploads separate across accounts", async () => {
  const file = new File([validPng()], "avatar.png", { type: "image/png" });
  await storeSignupAvatar("42", file);
  await storeSignupAvatar("43", file);
  expect(await readSignupAvatar("43")).toMatchObject({ size: file.size });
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
  const file = new File([validPng()], "avatar.png", { type: "image/png" });
  const key = "razeth.signupAvatar:42";
  expect(await storeSignupAvatar("42", file)).toBe(true);
  decode.mockRejectedValue(new Error("Invalid image"));
  expect(await readSignupAvatar("42")).toBeNull();
  expect(localStorage.getItem(key)).toBeNull();
  expect(await storeSignupAvatar("42", file)).toBe(false);
});

it("discards a draft that expires during decoding", async () => {
  const clock = jest.spyOn(Date, "now").mockReturnValue(0);
  try {
    const file = new File([validPng()], "avatar.png", { type: "image/png" });
    expect(await storeSignupAvatar("42", file)).toBe(true);
    decode.mockImplementationOnce(() => {
      clock.mockReturnValue(24 * 60 * 60 * 1000);
      return Promise.resolve();
    });
    expect(await readSignupAvatar("42")).toBeNull();
    expect(localStorage.getItem("razeth.signupAvatar:42")).toBeNull();
  } finally {
    clock.mockRestore();
  }
});
