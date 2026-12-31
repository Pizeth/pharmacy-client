import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { webcrypto } from "node:crypto";
import { TextEncoder } from "node:util";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import { TOKEN_KEY } from "@/types/constants";
import { AvatarSettings, saveCurrentAvatar } from "./AvatarSettings";

const mockRefresh = jest.fn();
jest.mock("@refinedev/core", () => ({
  useGetIdentity: () => ({ refetch: mockRefresh }),
}));

const imageUrl = "https://images.example.com/avatar.png";
const savedImage = "https://storage.example.com/avatar.png";
const originalFetch = globalThis.fetch;
const fetchMock = jest.fn();

beforeEach(() => {
  mockRefresh.mockReset().mockResolvedValue({ data: null });
  fetchMock.mockReset();
  sessionStorage.setItem(TOKEN_KEY, "initiating-session");
  globalThis.fetch = fetchMock;
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  sessionStorage.removeItem(TOKEN_KEY);
});

function mount() {
  const onSaved = jest.fn();
  render(
    <ThemeProvider theme={createTheme()}>
      <AvatarSettings user={{ id: 42, name: "Disposable User" }} onSaved={onSaved} />
    </ThemeProvider>,
  );
  return onSaved;
}

it("downloads a linked image anonymously and saves it as a multipart avatar upload", async () => {
  const onSaved = mount();
  const bytes = new Uint8Array([1, 2, 3]);
  fetchMock.mockResolvedValueOnce({
    ok: true,
    headers: { get: () => "IMAGE/PNG ; charset=utf-8" },
    body: {
      getReader: () => ({
        read: jest.fn().mockResolvedValueOnce({ done: false, value: bytes }).mockResolvedValueOnce({ done: true }),
        releaseLock: jest.fn(),
      }),
    },
  }).mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ user: { id: 42 } }) })
    .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ data: { image: savedImage } }) });

  fireEvent.change(screen.getByRole("textbox", { name: "Profile image" }), { target: { value: imageUrl } });
  fireEvent.click(screen.getByRole("button", { name: "Save avatar" }));

  expect(await screen.findByText("Avatar saved.")).toBeInTheDocument();
  expect(fetchMock).toHaveBeenNthCalledWith(1, imageUrl, expect.objectContaining({ credentials: "omit" }));
  const [endpoint, request] = fetchMock.mock.calls[2];
  expect(endpoint.pathname).toBe("/api/account/settings/avatar");
  expect(request.method).toBe("PATCH");
  expect(request.credentials).toBe("omit");
  expect(request.headers).toEqual({ Authorization: "Bearer initiating-session" });
  expect(request.body.get("avatar")).toMatchObject({ type: "image/png", size: bytes.length });
  expect(onSaved).toHaveBeenCalledWith(savedImage);
});

it("keeps the link available for retry if the host blocks the download", async () => {
  const onSaved = mount();
  fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
  const input = screen.getByRole("textbox", { name: "Profile image" });
  fireEvent.change(input, { target: { value: imageUrl } });
  fireEvent.click(screen.getByRole("button", { name: "Save avatar" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Could not download this image.");
  expect(input).toHaveValue(imageUrl);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(onSaved).not.toHaveBeenCalled();
});

it("does not report whitespace-only image input as an invalid URL", () => {
  mount();
  fireEvent.change(screen.getByRole("textbox", { name: "Profile image" }), { target: { value: "   " } });
  expect(screen.queryByText("Enter a direct HTTPS image URL.")).not.toBeInTheDocument();
});

it("lets the owner select a public GitHub avatar before saving", async () => {
  mount();
  const avatar = "https://avatars.githubusercontent.com/u/583231?v=4";
  fetchMock.mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ avatar_url: avatar }) });

  fireEvent.click(screen.getByRole("button", { name: "Find from web" }));
  fireEvent.change(screen.getByRole("textbox", { name: "GitHub username" }), { target: { value: "octocat" } });
  fireEvent.click(screen.getByRole("button", { name: "Find GitHub avatar" }));
  fireEvent.click(await screen.findByRole("button", { name: "Use GitHub avatar" }));

  expect(fetchMock).toHaveBeenCalledWith("https://api.github.com/users/octocat", expect.objectContaining({ credentials: "omit" }));
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("textbox", { name: "Profile image" })).toHaveValue(avatar);
  expect(screen.getByRole("button", { name: "Save avatar" })).toBeEnabled();
});

it("reflects an externally refreshed avatar while mounted", () => {
  const theme = createTheme();
  const view = (image: string) => <ThemeProvider theme={theme}>
    <AvatarSettings user={{ id: 42, name: "Disposable User", image }} onSaved={jest.fn()} />
  </ThemeProvider>;
  const { rerender } = render(view("https://storage.example.com/old.png"));
  expect(screen.getByRole("img", { name: "Avatar preview" })).toHaveAttribute("src", "https://storage.example.com/old.png");
  rerender(view("https://storage.example.com/new.png"));
  expect(screen.getByRole("img", { name: "Avatar preview" })).toHaveAttribute("src", "https://storage.example.com/new.png");
});

it.each([
  { current: savedImage, failed: false, stale: true },
  { current: savedImage, failed: false, stale: false, generated: true },
  { current: savedImage, failed: false, stale: false },
  { current: "https://storage.example.com/newer.png", failed: false, stale: false },
  { current: "https://storage.example.com/retry.png", failed: true, stale: false },
])("uses the current avatar after a concurrent refresh: $current, failed: $failed", async ({ current, failed, stale, generated }) => {
  mockRefresh.mockResolvedValue({ data: { id: 42, image: stale ? "https://storage.example.com/old.png" : current } });
  if (generated) mockRefresh.mockResolvedValue({ data: { id: 42, image: null, avatar: "https://storage.example.com/initials.png" } });
  if (failed) mockRefresh.mockResolvedValueOnce({
    data: { id: 42, image: "https://storage.example.com/old.png" },
    error: new Error("Refresh failed"),
  });
  const theme = createTheme();
  const onSaved = jest.fn();
  const view = (image: string) => <ThemeProvider theme={theme}>
    <AvatarSettings user={{ id: 42, name: "Disposable User", image }} onSaved={onSaved} />
  </ThemeProvider>;
  fetchMock.mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ user: { id: 42 } }) })
    .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ data: { image: savedImage } }) });
  const createObjectUrl = Object.getOwnPropertyDescriptor(URL, "createObjectURL");
  const revokeObjectUrl = Object.getOwnPropertyDescriptor(URL, "revokeObjectURL");
  Object.defineProperty(URL, "createObjectURL", { configurable: true, value: jest.fn(() => "blob:new-avatar") });
  Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: jest.fn() });
  try {
    const { rerender } = render(view("https://storage.example.com/old.png"));
    fireEvent.change(screen.getByLabelText("Profile image file"), {
      target: { files: [new File(["image"], "avatar.png", { type: "image/png" })] },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save avatar" }));
    rerender(view("https://storage.example.com/refreshed.png"));
    expect(await screen.findByText("Avatar saved.")).toBeInTheDocument();
    expect(mockRefresh).toHaveBeenCalledTimes(failed ? 2 : 1);
    expect(onSaved).toHaveBeenCalledWith(current);
    await waitFor(() => {
      expect(screen.getByRole("img", { name: "Avatar preview" })).toHaveAttribute("src", current);
    });
    rerender(view("https://storage.example.com/external.png"));
    expect(screen.getByRole("img", { name: "Avatar preview" })).toHaveAttribute("src", "https://storage.example.com/external.png");
  } finally {
    if (createObjectUrl) Object.defineProperty(URL, "createObjectURL", createObjectUrl);
    else Reflect.deleteProperty(URL, "createObjectURL");
    if (revokeObjectUrl) Object.defineProperty(URL, "revokeObjectURL", revokeObjectUrl);
    else Reflect.deleteProperty(URL, "revokeObjectURL");
  }
});

it("does not upload a remote avatar after the initiating session changes", async () => {
  const onSaved = mount();
  fetchMock.mockImplementationOnce(() => {
    sessionStorage.setItem(TOKEN_KEY, "successor-session");
    return Promise.resolve({
      ok: true,
      headers: { get: () => "IMAGE/PNG ; charset=utf-8" },
      body: {
        getReader: () => ({
          read: jest.fn().mockResolvedValueOnce({ done: false, value: new Uint8Array([1]) }).mockResolvedValueOnce({ done: true }),
          releaseLock: jest.fn(),
        }),
      },
    });
  }).mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ user: { id: 99 } }) });
  fireEvent.change(screen.getByRole("textbox", { name: "Profile image" }), { target: { value: imageUrl } });
  fireEvent.click(screen.getByRole("button", { name: "Save avatar" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Your session changed.");
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(onSaved).not.toHaveBeenCalled();
});
it("rejects a local file when the authenticated account differs from the editor", async () => {
  fetchMock.mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ user: { id: 99 } }) });
  const file = new File(["image"], "avatar.png", { type: "image/png" });
  await expect(saveCurrentAvatar(file, null, new AbortController().signal, 42)).rejects.toThrow("Your session changed.");
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it("pins cookie-only uploads to the verified session credential", async () => {
  sessionStorage.removeItem(TOKEN_KEY);
  fetchMock.mockResolvedValueOnce({
    ok: true, json: () => Promise.resolve({ user: { id: 42 }, session: { token: "verified-session" } }),
  }).mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ data: { image: savedImage } }) });
  const file = new File(["image"], "avatar.png", { type: "image/png" });
  await expect(saveCurrentAvatar(file, null, new AbortController().signal, 42)).resolves.toBe(savedImage);
  expect(fetchMock.mock.calls[0][1]).toMatchObject({ credentials: "include" });
  expect(fetchMock.mock.calls[1][1]).toMatchObject({
    method: "PATCH", credentials: "omit", headers: { Authorization: "Bearer verified-session" },
  });
});
describe("registration Gravatar", () => {
  const email = " MyEmailAddress@example.com ";
  const gravatarUrl = "https://www.gravatar.com/avatar/84059b07d4be67b806386c0aad8070a23f18836bbaae342275dc0a83414c32ee?s=256&d=404&r=g";
  const avatarResponse = () => ({
    ok: true,
    headers: { get: () => "IMAGE/PNG ; charset=utf-8" },
    body: {
      getReader: () => ({
        read: jest.fn().mockResolvedValueOnce({ done: false, value: new Uint8Array([1, 2, 3]) }).mockResolvedValueOnce({ done: true }),
        releaseLock: jest.fn(),
      }),
    },
  });
  const subtleDescriptor = Object.getOwnPropertyDescriptor(globalThis.crypto, "subtle");
  const textEncoderDescriptor = Object.getOwnPropertyDescriptor(globalThis, "TextEncoder");
  const createObjectUrlDescriptor = Object.getOwnPropertyDescriptor(URL, "createObjectURL");
  const revokeObjectUrlDescriptor = Object.getOwnPropertyDescriptor(URL, "revokeObjectURL");

  beforeEach(() => {
    Object.defineProperty(globalThis.crypto, "subtle", { configurable: true, value: webcrypto.subtle });
    Object.defineProperty(globalThis, "TextEncoder", { configurable: true, value: TextEncoder });
    Object.defineProperty(URL, "createObjectURL", { configurable: true, value: jest.fn(() => "blob:gravatar-preview") });
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: jest.fn() });
  });

  afterEach(() => {
    if (subtleDescriptor) Object.defineProperty(globalThis.crypto, "subtle", subtleDescriptor);
    else Reflect.deleteProperty(globalThis.crypto, "subtle");
    if (textEncoderDescriptor) Object.defineProperty(globalThis, "TextEncoder", textEncoderDescriptor);
    else Reflect.deleteProperty(globalThis, "TextEncoder");
    if (createObjectUrlDescriptor) Object.defineProperty(URL, "createObjectURL", createObjectUrlDescriptor);
    else Reflect.deleteProperty(URL, "createObjectURL");
    if (revokeObjectUrlDescriptor) Object.defineProperty(URL, "revokeObjectURL", revokeObjectUrlDescriptor);
    else Reflect.deleteProperty(URL, "revokeObjectURL");
  });

  function mountSignup(image?: string | null) {
    const onSaved = jest.fn();
    render(<ThemeProvider theme={createTheme()}>
      <AvatarSettings user={{ id: 42, name: "Disposable User", email, image }} afterSignup onSaved={onSaved} />
    </ThemeProvider>);
    return onSaved;
  }

  it("prefills a matching Gravatar and uploads it only when the owner saves", async () => {
    fetchMock.mockResolvedValueOnce(avatarResponse())
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ user: { id: 42 } }) })
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ data: { image: savedImage } }) });
    const onSaved = mountSignup();
    expect(await screen.findByText("Gravatar")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save avatar" })).toBeEnabled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(gravatarUrl, expect.objectContaining({
      credentials: "omit", redirect: "error", referrerPolicy: "no-referrer",
    }));
    fireEvent.click(screen.getByRole("button", { name: "Save avatar" }));
    expect(await screen.findByText("Avatar saved.")).toBeInTheDocument();
    expect(fetchMock.mock.calls[2][1].body.get("avatar")).toMatchObject({ name: "Gravatar", type: "image/png", size: 3 });
    expect(onSaved).toHaveBeenCalledWith(savedImage);
  });

  it("keeps the generated default when Gravatar has no match", async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, headers: { get: () => "text/plain" } });
    mountSignup();
    await waitFor(() => { expect(fetchMock).toHaveBeenCalledTimes(1); });
    expect(screen.getByRole("button", { name: "Save avatar" })).toBeDisabled();
    expect(screen.queryByText("Gravatar")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Continue to profile verification" })).toBeEnabled();
  });

  it("does not overwrite a URL entered before the lookup completes", async () => {
    let finish!: (response: ReturnType<typeof avatarResponse>) => void;
    fetchMock.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    mountSignup();
    await waitFor(() => { expect(fetchMock).toHaveBeenCalledTimes(1); });
    fireEvent.change(screen.getByRole("textbox", { name: "Profile image" }), { target: { value: imageUrl } });
    await act(() => { finish(avatarResponse()); return Promise.resolve(); });
    expect(screen.getByRole("textbox", { name: "Profile image" })).toHaveValue(imageUrl);
    expect(screen.queryByText("Gravatar")).not.toBeInTheDocument();
  });

  it("keeps an existing avatar without a Gravatar request", () => {
    mountSignup(savedImage);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
