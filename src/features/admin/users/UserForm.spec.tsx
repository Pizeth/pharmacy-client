import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { UserForm } from "./UserForm";
import { usersApi } from "./api";
import { rolesApi } from "../roles/api";
jest.mock("@/lib/auth-client", () => ({ authClient: { admin: {} } }));
const mockEmail = jest.fn().mockResolvedValue(true);
const mockUsername = jest.fn().mockResolvedValue(true);
jest.mock("@/lib/hooks/useFieldValidation", () => ({ useAsyncFieldRule: (source: string) => ({ validate: source === "email" ? mockEmail : mockUsername, invalidate: jest.fn() }) }));
const record = { id: "12", name: "Jane", username: "jane1", email: "jane@example.com", role: "user" };
const revokePreviewUrl = jest.fn();
Object.defineProperties(URL, {
  createObjectURL: { configurable: true, value: jest.fn(() => "blob:avatar-preview") },
  revokeObjectURL: { configurable: true, value: revokePreviewUrl },
});
beforeEach(() => { mockEmail.mockReset().mockResolvedValue(true); mockUsername.mockReset().mockResolvedValue(true); });
afterEach(() => jest.restoreAllMocks());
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
it("accepts an image URL in place of an uploaded avatar", async () => {
  const save = jest.spyOn(usersApi, "save").mockResolvedValue(record);
  const upload = jest.spyOn(usersApi, "uploadInitialAvatar");
  const success = mount("create");
  await act(() => { fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: "Jane" } }); return Promise.resolve(); });
  await act(() => { fireEvent.change(screen.getByLabelText(/Email/), { target: { value: record.email } }); return Promise.resolve(); });
  await act(() => { fireEvent.change(screen.getByLabelText(/Username/), { target: { value: "jane1" } }); return Promise.resolve(); });
  await act(() => { fireEvent.change(screen.getByLabelText(/Temporary password/), { target: { value: "temporary-pass123" } }); return Promise.resolve(); });
  await waitFor(() => { expect(screen.getByRole("button", { name: "Create user" })).toBeEnabled(); });
  fireEvent.mouseDown(screen.getByRole("combobox", { name: /Avatar source/ }));
  fireEvent.click(await screen.findByRole("option", { name: "Image URL" }));
  const field = screen.getByRole("textbox", { name: "Image URL" });
  fireEvent.change(field, { target: { value: "http://images.example.com/avatar.png" } });
  expect(screen.getByRole("button", { name: "Create user" })).toBeDisabled();
  const url = "https://images.example.com/avatar.png";
  fireEvent.change(field, { target: { value: url } });
  expect(screen.getByRole("img", { name: "Avatar preview" })).toHaveAttribute("src", url);
  fireEvent.click(screen.getByRole("button", { name: "Create user" }));
  await waitFor(() => { expect(success).toHaveBeenCalled(); });
  expect(save).toHaveBeenCalledWith("create", expect.objectContaining({ name: "Jane" }), undefined, url);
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
  const invalidateQueries = jest.spyOn(QueryClient.prototype, "invalidateQueries");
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
  expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["admin-users", "list"] });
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
