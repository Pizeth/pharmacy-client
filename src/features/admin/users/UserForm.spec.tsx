import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { UserForm } from "./UserForm";
import { usersApi } from "./api";
import { rolesApi } from "../roles/api";
jest.mock("@/lib/auth-client", () => ({ authClient: { admin: {} } }));
jest.mock("@refinedev/core", () => ({
  ...jest.requireActual("@refinedev/core"),
  useGetIdentity: () => ({ refetch: () => Promise.resolve() }),
}));
const mockEmail = jest.fn().mockResolvedValue(true);
const mockUsername = jest.fn().mockResolvedValue(true);
jest.mock("@/lib/hooks/useFieldValidation", () => ({ useAsyncFieldRule: (source: string) => ({ validate: source === "email" ? mockEmail : mockUsername, invalidate: jest.fn() }) }));
const record = { id: "12", name: "Jane", username: "jane1", email: "jane@example.com", role: "user" };
const revokePreviewUrl = jest.fn();
const originalFetch = window.fetch;
Object.defineProperties(URL, {
  createObjectURL: { configurable: true, value: jest.fn(() => "blob:avatar-preview") },
  revokeObjectURL: { configurable: true, value: revokePreviewUrl },
});
beforeEach(() => { mockEmail.mockReset().mockResolvedValue(true); mockUsername.mockReset().mockResolvedValue(true); });
afterEach(() => {
  window.fetch = originalFetch;
  jest.restoreAllMocks();
});
function mount(mode: "create" | "edit" | "delete") {
  const success = jest.fn();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } } });
  render(<QueryClientProvider client={client}><UserForm mode={mode} record={mode === "create" ? undefined : record} onCancel={jest.fn()} onSuccess={success} /></QueryClientProvider>);
  return success;
}
it("validates create fields and submits the shared form", async () => {
  const save = jest.spyOn(usersApi, "save").mockResolvedValue(record); mount("create");
  expect(await screen.findByRole("button", { name: "Create user" })).toBeDisabled();
  expect(save).not.toHaveBeenCalled();
  await act(() => { fireEvent.change(screen.getByLabelText(/Name/), { target: { value: "Jane" } }); return Promise.resolve(); });
  await act(() => { fireEvent.change(screen.getByLabelText(/Email/), { target: { value: "jane@example.com" } }); return Promise.resolve(); });
  await act(() => { fireEvent.change(screen.getByLabelText(/Username/), { target: { value: "jane1" } }); return Promise.resolve(); });
  await act(() => { fireEvent.change(screen.getByLabelText(/Temporary password/), { target: { value: "temporary-pass123" } }); return Promise.resolve(); });
  const submit = await screen.findByRole("button", { name: "Create user" });
  await waitFor(() => { expect(submit).toBeEnabled(); });
  fireEvent.click(submit);
  await waitFor(() => {
    expect(save.mock.calls[0]?.slice(0, 2)).toEqual([
      "create", expect.objectContaining({ name: "Jane", email: "jane@example.com" }),
    ]);
  });
});
it("blocks a username or email that signup reports as already registered", async () => {
  mockEmail.mockResolvedValue("Email already exists");
  mockUsername.mockResolvedValue("Username already exists");
  const save = jest.spyOn(usersApi, "save"); mount("create");
  fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: "Jane" } });
  fireEvent.change(screen.getByLabelText(/Username/), { target: { value: "jane1" } });
  fireEvent.change(screen.getByLabelText(/Email/), { target: { value: "jane@example.com" } });
  fireEvent.change(screen.getByLabelText(/Temporary password/), { target: { value: "temporary-pass123" } });
  expect(await screen.findByText("Email already exists")).toBeInTheDocument();
  expect(await screen.findByText("Username already exists")).toBeInTheDocument();
  fireEvent.click(await screen.findByRole("button", { name: "Create user" }));
  await waitFor(() => { expect(screen.getByText("Email already exists")).toBeInTheDocument(); });
  expect(save).not.toHaveBeenCalled();
});
it("submits a create draft once and preserves it after a server-side conflict", async () => {
  let rejectCreate!: (error: Error) => void;
  const save = jest.spyOn(usersApi, "save")
    .mockImplementationOnce(() => new Promise((_resolve, reject) => { rejectCreate = reject; }))
    .mockResolvedValueOnce(record);
  const success = mount("create");
  await act(() => { fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: record.name } }); return Promise.resolve(); });
  await act(() => { fireEvent.change(screen.getByLabelText(/Username/), { target: { value: record.username } }); return Promise.resolve(); });
  await act(() => { fireEvent.change(screen.getByLabelText(/Email/), { target: { value: record.email } }); return Promise.resolve(); });
  await act(() => { fireEvent.change(screen.getByLabelText(/Temporary password/), { target: { value: "temporary-pass123" } }); return Promise.resolve(); });
  const submit = screen.getByRole("button", { name: "Create user" });
  await waitFor(() => { expect(submit).toBeEnabled(); });
  const form = submit.closest("form");
  if (!form) throw new Error("Create user button must belong to a form");
  fireEvent.submit(form);
  fireEvent.submit(form);
  await waitFor(() => { expect(save).toHaveBeenCalledTimes(1); });
  await act(() => { rejectCreate(new Error("Email already exists")); return Promise.resolve(); });
  expect(await screen.findByText("Email already exists")).toBeInTheDocument();
  expect(screen.getByLabelText(/^Name/)).toHaveValue(record.name);
  expect(success).not.toHaveBeenCalled();

  await act(() => { fireEvent.change(screen.getByLabelText(/Email/), { target: { value: "another@example.com" } }); return Promise.resolve(); });
  await waitFor(() => { expect(screen.getByRole("button", { name: "Create user" })).toBeEnabled(); });
  fireEvent.click(screen.getByRole("button", { name: "Create user" }));
  await waitFor(() => { expect(success).toHaveBeenCalledTimes(1); });
  expect(save).toHaveBeenCalledTimes(2);
});
it("retries the optional avatar without creating a second account", async () => {
  const save = jest.spyOn(usersApi, "save").mockResolvedValue(record);
  const upload = jest.spyOn(usersApi, "uploadInitialAvatar")
    .mockRejectedValueOnce(new Error("Upload failed"))
    .mockImplementationOnce(() => Promise.resolve());
  const success = mount("create");
  await act(() => { fireEvent.change(screen.getByLabelText(/Name/), { target: { value: "Jane" } }); return Promise.resolve(); });
  await act(() => { fireEvent.change(screen.getByLabelText(/Email/), { target: { value: "jane@example.com" } }); return Promise.resolve(); });
  await act(() => { fireEvent.change(screen.getByLabelText(/Username/), { target: { value: "jane1" } }); return Promise.resolve(); });
  await act(() => { fireEvent.change(screen.getByLabelText(/Temporary password/), { target: { value: "temporary-pass123" } }); return Promise.resolve(); });
  const submit = await screen.findByRole("button", { name: "Create user" });
  await waitFor(() => { expect(submit).toBeEnabled(); });
  const avatar = new File(["image"], "avatar.png", { type: "image/png" });
  fireEvent.change(screen.getByLabelText("Avatar file (optional)"), { target: { files: [avatar] } });
  expect(screen.getByRole("img", { name: "Avatar preview" })).toHaveAttribute("src", "blob:avatar-preview");
  expect(submit).toBeEnabled();
  fireEvent.click(submit);
  expect(await screen.findByText("Upload failed")).toBeInTheDocument();
  expect(success).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Retry avatar upload" }));
  await waitFor(() => { expect(success).toHaveBeenCalledTimes(1); });
  expect(save).toHaveBeenCalledTimes(1);
  expect(upload).toHaveBeenCalledTimes(2);
  expect(upload).toHaveBeenLastCalledWith(record.id, avatar);
  cleanup();
  expect(revokePreviewUrl).toHaveBeenCalledWith("blob:avatar-preview");
});
it.each(["direct", "generated"])("accepts a %s image URL in place of an uploaded avatar", async (source) => {
  const save = jest.spyOn(usersApi, "save").mockResolvedValue(record);
  const upload = jest.spyOn(usersApi, "uploadInitialAvatar");
  const success = mount("create");
  await act(() => { fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: "Jane" } }); return Promise.resolve(); });
  await act(() => { fireEvent.change(screen.getByLabelText(/Email/), { target: { value: record.email } }); return Promise.resolve(); });
  await act(() => { fireEvent.change(screen.getByLabelText(/Username/), { target: { value: "jane1" } }); return Promise.resolve(); });
  await act(() => { fireEvent.change(screen.getByLabelText(/Temporary password/), { target: { value: "temporary-pass123" } }); return Promise.resolve(); });
  await waitFor(() => { expect(screen.getByRole("button", { name: "Create user" })).toBeEnabled(); });
  const field = screen.getByRole("textbox", { name: "Image URL" });
  fireEvent.change(field, { target: { value: "http://images.example.com/avatar.png" } });
  expect(screen.getByRole("button", { name: "Create user" })).toBeDisabled();
  const directUrl = "https://images.example.com/avatar.png";
  const expectedUrl = source === "generated" ? expect.stringMatching(/\/images\/bottts\/png\?seed=/) : directUrl;
  if (source === "generated") {
    fireEvent.click(screen.getByRole("button", { name: "Find from web" }));
    expect(screen.getByRole("textbox", { name: "GitHub username" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Use bottts avatar" }));
  } else {
    fireEvent.change(field, { target: { value: directUrl } });
  }
  expect(screen.getByRole("img", { name: "Avatar preview" })).toHaveAttribute("src", expectedUrl);
  fireEvent.click(screen.getByRole("button", { name: "Create user" }));
  await waitFor(() => { expect(success).toHaveBeenCalled(); });
  expect(save).toHaveBeenCalledWith("create", expect.objectContaining({ name: "Jane" }), undefined, expectedUrl);
  expect(upload).not.toHaveBeenCalled();
});
it("keeps the edit form open when the API rejects an update", async () => {
  jest.spyOn(usersApi, "save").mockRejectedValue(new Error("Email already exists")); const success = mount("edit");
  const submit = await screen.findByRole("button", { name: "Save changes" });
  expect(submit).toBeDisabled();
  fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: "Jane Doe" } });
  await waitFor(() => { expect(submit).toBeEnabled(); });
  fireEvent.click(submit);
  expect(await screen.findByText("Email already exists")).toBeInTheDocument(); expect(success).not.toHaveBeenCalled();
  expect(mockEmail).not.toHaveBeenCalled(); expect(mockUsername).not.toHaveBeenCalled();
});

it.each(["valid file", "upload failure", "invalid URL"])("saves the verified owner's profile with %s", async (avatarCase) => {
  const client = new QueryClient();
  const save = jest.spyOn(usersApi, "save").mockResolvedValue({ ...record, name: "Updated name" });
  const upload = jest.fn().mockResolvedValue({
    ok: true,
    json: () => Promise.resolve({ data: { image: "https://storage.example.com/avatar.png" } }),
  } as Response);
  if (avatarCase === "upload failure") upload.mockResolvedValueOnce({ ok: false } as Response).mockResolvedValueOnce({ ok: false } as Response);
  const fetchAvatar = (input: RequestInfo | URL, options?: RequestInit) =>
    options?.method === "PATCH" ? upload(input, options) : Promise.resolve({
      ok: true, json: () => Promise.resolve({ user: { id: record.id }, session: { token: "test-session" } }),
    } as Response);
  window.fetch = fetchAvatar;
  const user = { ...record, emailVerified: true };
  const edit = (actorId: string) => <QueryClientProvider client={client}>
    <UserForm mode="edit" record={user} actorId={actorId} onCancel={jest.fn()} onSuccess={jest.fn()} />
  </QueryClientProvider>;
  const { rerender } = render(edit("99"));
  expect(screen.queryByRole("textbox", { name: "Profile image" })).not.toBeInTheDocument();
  rerender(edit(user.id));
  const name = screen.getByLabelText(/^Name/);
  await act(() => { fireEvent.change(name, { target: { value: "Updated name" } }); return Promise.resolve(); });
  const file = new File(["image"], "avatar.png", { type: "image/png" });
  const fileInput = screen.getByLabelText("Profile image file");
  if (avatarCase === "invalid URL") {
    fireEvent.change(screen.getByRole("textbox", { name: "Profile image" }), { target: { value: "invalid-url" } });
  } else {
    fireEvent.change(fileInput, { target: { files: [file] } });
  }
  expect(screen.queryByRole("button", { name: "Save avatar" })).not.toBeInTheDocument();
  const submit = screen.getByRole("button", { name: "Save changes" });
  await waitFor(() => { expect(submit).toBeEnabled(); });
  fireEvent.click(submit);
  await waitFor(() => { expect(save).toHaveBeenCalledTimes(1); });
  const initialUploads = avatarCase === "invalid URL" ? 0 : 1;
  expect(upload).toHaveBeenCalledTimes(initialUploads);
  expect(save).toHaveBeenCalledWith("edit", expect.objectContaining({ name: "Updated name" }), user);
  if (avatarCase !== "valid file") {
    expect(await screen.findByText("Your other changes were saved.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue without avatar" })).toBeEnabled();
    if (avatarCase === "invalid URL") fireEvent.change(fileInput, { target: { files: [file] } });
    fireEvent.click(submit);
    await waitFor(() => { expect(upload).toHaveBeenCalledTimes(initialUploads + 1); });
    expect(save).toHaveBeenCalledTimes(1);
    if (avatarCase === "upload failure") {
      await waitFor(() => { expect(screen.getByRole("button", { name: "Continue without avatar" })).toBeEnabled(); });
    }
  }
});
function mockEditableRole() {
  jest.spyOn(rolesApi, "userAssignment").mockResolvedValue({ roleId: null, version: 2, editable: true });
  jest.spyOn(rolesApi, "list").mockResolvedValue([{
    id: 5, name: "EDITOR", description: null, icon: null, color: null, isEnabled: true,
    objectVersionId: 1, createdAt: "", updatedAt: "", userCount: 0, isProtected: false, permissions: [],
  }]);
}
it("saves the application role with the version shown in the form", async () => {
  mockEditableRole();
  const assign = jest.spyOn(rolesApi, "assignUserRole").mockResolvedValue({ roleId: 5, version: 3, editable: true });
  const saveUser = jest.spyOn(usersApi, "save");
  mount("edit");
  const role = await screen.findByRole("combobox", { name: "Application role" });
  await waitFor(() => { expect(role).not.toHaveAttribute("aria-disabled", "true"); });
  fireEvent.mouseDown(role);
  fireEvent.click(await screen.findByRole("option", { name: "EDITOR" }));
  const submit = screen.getByRole<HTMLButtonElement>("button", { name: "Save changes" });
  const userForm = submit.form;
  if (!userForm) throw new Error("Save user must be associated with its form.");
  fireEvent.click(submit);
  fireEvent.submit(userForm);
  expect(screen.getByText("Another save is in progress. Try again when it finishes.")).toBeInTheDocument();
  await waitFor(() => { expect(assign).toHaveBeenCalledTimes(1); });
  expect(assign).toHaveBeenCalledWith(record.id, 5, 2);
  expect(saveUser).not.toHaveBeenCalled();
});
it("refreshes untouched identity fields while keeping unsaved edits", async () => {
  mockEditableRole();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const onCancel = jest.fn();
  const onSuccess = jest.fn();
  const editor = (user: typeof record) => (
    <QueryClientProvider client={client}>
      <UserForm mode="edit" record={user} onCancel={onCancel} onSuccess={onSuccess} />
    </QueryClientProvider>
  );
  const { rerender } = render(editor(record));
  fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: "Jane Doe" } });
  rerender(editor({ ...record, email: "jane.updated@example.com" }));
  await waitFor(() => {
    expect(screen.getByLabelText(/^Email/)).toHaveValue("jane.updated@example.com");
  });
  expect(screen.getByLabelText(/^Name/)).toHaveValue("Jane Doe");
});
it("retries only the role when identity was already saved", async () => {
  mockEditableRole();
  let finishRefresh!: () => void;
  const refresh = new Promise<void>(resolve => { finishRefresh = resolve; });
  const invalidateQueries = jest.spyOn(QueryClient.prototype, "invalidateQueries").mockReturnValueOnce(refresh);
  const saveUser = jest.spyOn(usersApi, "save").mockResolvedValue({ ...record, name: "Jane Doe" });
  const assign = jest.spyOn(rolesApi, "assignUserRole")
    .mockRejectedValueOnce(new Error("Role service unavailable"))
    .mockResolvedValue({ roleId: 5, version: 3, editable: true });
  const success = mount("edit");
  fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: "Jane Doe" } });
  const role = await screen.findByRole("combobox", { name: "Application role" });
  await waitFor(() => { expect(role).not.toHaveAttribute("aria-disabled", "true"); });
  fireEvent.mouseDown(role);
  fireEvent.click(await screen.findByRole("option", { name: "EDITOR" }));
  const submit = screen.getByRole("button", { name: "Save changes" });
  await waitFor(() => { expect(submit).toBeEnabled(); });
  fireEvent.click(submit);
  expect(await screen.findByText("User details were saved. The application role was not saved.")).toBeInTheDocument();
  expect(success).not.toHaveBeenCalled();
  expect(invalidateQueries).toHaveBeenCalledTimes(1);
  expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["admin-users"] });
  finishRefresh();
  await waitFor(() => { expect(submit).toBeEnabled(); });
  fireEvent.click(submit);
  await waitFor(() => { expect(success).toHaveBeenCalledTimes(1); });
  expect(saveUser).toHaveBeenCalledTimes(1);
  expect(assign).toHaveBeenCalledTimes(2);
});
it("can retry both failed role queries without reopening the form", async () => {
  jest.spyOn(rolesApi, "userAssignment")
    .mockRejectedValueOnce(new Error("Assignment unavailable"))
    .mockResolvedValue({ roleId: null, version: 2, editable: true });
  jest.spyOn(rolesApi, "list")
    .mockRejectedValueOnce(new Error("Roles unavailable"))
    .mockResolvedValue([]);
  mount("edit");
  fireEvent.click(await screen.findByRole("button", { name: "Retry loading assignment" }));
  fireEvent.click(await screen.findByRole("button", { name: "Retry loading roles" }));
  const role = screen.getByRole("combobox", { name: "Application role" });
  await waitFor(() => { expect(role).not.toHaveAttribute("aria-disabled", "true"); });
});
it("only deletes after confirmation and blocks repeated submissions", async () => {
  let resolve!: (value: typeof record) => void;
  const save = jest.spyOn(usersApi, "save").mockImplementation(() => new Promise(done => { resolve = done; })); const success = mount("delete");
  expect(save).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Delete user" }));
  const pending = await screen.findByRole("button", { name: "Saving…" });
  expect(pending).toBeDisabled();
  fireEvent.click(pending);
  await waitFor(() => { expect(save).toHaveBeenCalledTimes(1); }); resolve(record); await waitFor(() => { expect(success).toHaveBeenCalled(); });
});

it("retries the profile while the original avatar upload continues", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const user = { ...record, emailVerified: true };
  const save = jest.spyOn(usersApi, "save")
    .mockRejectedValueOnce(new Error("Profile unavailable")).mockResolvedValue({ ...user, name: "Updated name" });
  let completeUpload!: (response: Response) => void;
  const upload = jest.fn(() => new Promise<Response>(resolve => { completeUpload = resolve; }));
  window.fetch = (_input, options) => options?.method === "PATCH" ? upload() : Promise.resolve({
    ok: true, json: () => Promise.resolve({ user: { id: user.id }, session: { token: "test-session" } }),
  } as Response);
  const onSuccess = jest.fn();
  render(<QueryClientProvider client={client}>
    <UserForm mode="edit" record={user} actorId={user.id} onCancel={jest.fn()} onSuccess={onSuccess} />
  </QueryClientProvider>);
  fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: "Updated name" } });
  const file = new File(["image"], "avatar.png", { type: "image/png" });
  fireEvent.change(screen.getByLabelText("Profile image file"), { target: { files: [file] } });
  const submit = await screen.findByRole("button", { name: "Save changes" });
  await waitFor(() => { expect(submit).toBeEnabled(); });
  fireEvent.click(submit);
  expect(await screen.findByText("Profile unavailable")).toBeInTheDocument();
  await waitFor(() => { expect(upload).toHaveBeenCalledTimes(1); expect(submit).toBeEnabled(); });
  fireEvent.click(submit);
  await waitFor(() => { expect(save).toHaveBeenCalledTimes(2); });
  expect(upload).toHaveBeenCalledTimes(1);
  expect(onSuccess).not.toHaveBeenCalled();
  completeUpload({ ok: true, json: () => Promise.resolve({ data: { image: "https://storage.example.com/avatar.png" } }) } as Response);
  await waitFor(() => { expect(onSuccess).toHaveBeenCalledTimes(1); });
});