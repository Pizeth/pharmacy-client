import { fireEvent, render, screen } from "@testing-library/react";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import { AvatarSettings } from "./AvatarSettings";

jest.mock("@refinedev/core", () => ({
  useGetIdentity: () => ({ refetch: () => Promise.resolve() }),
}));

const imageUrl = "https://images.example.com/avatar.png";
const savedImage = "https://storage.example.com/avatar.png";
const originalFetch = globalThis.fetch;
const fetchMock = jest.fn();

beforeEach(() => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock;
});

afterEach(() => {
  globalThis.fetch = originalFetch;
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
    headers: { get: () => "image/png" },
    body: {
      getReader: () => ({
        read: jest.fn().mockResolvedValueOnce({ done: false, value: bytes }).mockResolvedValueOnce({ done: true }),
        releaseLock: jest.fn(),
      }),
    },
  }).mockResolvedValueOnce({ ok: true, json: async () => ({ data: { image: savedImage } }) });

  fireEvent.change(screen.getByRole("textbox", { name: "Profile image" }), { target: { value: imageUrl } });
  fireEvent.click(screen.getByRole("button", { name: "Save avatar" }));

  expect(await screen.findByText("Avatar saved.")).toBeInTheDocument();
  expect(fetchMock).toHaveBeenNthCalledWith(1, imageUrl, expect.objectContaining({ credentials: "omit" }));
  const [endpoint, request] = fetchMock.mock.calls[1];
  expect(endpoint.pathname).toBe("/api/account/settings/avatar");
  expect(request.method).toBe("PATCH");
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
