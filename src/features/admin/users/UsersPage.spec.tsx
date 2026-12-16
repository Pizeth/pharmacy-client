import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { UsersPage } from "./UsersPage";
import { usersApi } from "./api";
import { useAdminAccess } from "../social/useAdminAccess";

// These browser-style tests mount the full MUI DataTable and open portals.
// Keep Testing Library's assertion deadlines while allowing slow CI rendering.
jest.setTimeout(90_000);

jest.mock("@/lib/auth-client", () => ({ authClient: { admin: {} } }));
jest.mock("@refinedev/core", () => ({
  ...jest.requireActual("@refinedev/core"),
  useGetIdentity: () => ({ refetch: () => Promise.resolve() }),
}));
const mockPush = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock("../social/useAdminAccess", () => ({ useAdminAccess: jest.fn() }));
jest.mock("@/components/layouts/ResourcePage", () => ({ ResourcePage: ({ children }: { children: React.ReactNode }) => children }));
const record = { id: "12", name: "Jane", email: "jane@example.com", role: "user" };
beforeEach(() => {
  mockPush.mockClear();
  localStorage.clear();
  jest.spyOn(usersApi, "get").mockResolvedValue({ ...record, name: "Fresh Jane", username: "fresh.jane" });
  jest.spyOn(usersApi, "roles").mockResolvedValue([]);
});
afterEach(() => jest.restoreAllMocks());
function mount({ canBan = false, actorId = "1" } = {}) {
  jest.mocked(useAdminAccess).mockReturnValue({ allowed: true, isLoading: false, data: { id: actorId } } as ReturnType<typeof useAdminAccess>);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  // These tests exercise rendering with a known permission result. Avoid
  // remounting DataTable action columns while selecting and opening the menu.
  for (const [key, allowed] of [
    [["admin-roles", "assignment-permission", actorId], false],
    [["admin-users", "ban-permission", actorId], canBan],
    [["admin-users", "revoke-permission", actorId], false],
  ] as const) {
    client.setQueryDefaults(key, { staleTime: Infinity });
    client.setQueryData(key, allowed);
  }
  render(<QueryClientProvider client={client}><UsersPage /></QueryClientProvider>);
}
it("loads live users and requires selection before editing", async () => {
  const list = jest.spyOn(usersApi, "list").mockResolvedValue({ users: [record], total: 1 }); mount();
  expect(await screen.findByText("jane@example.com")).toBeInTheDocument();
  expect(list).toHaveBeenCalledWith(0, 25, "", [], [], expect.any(AbortSignal));
  const edit = screen.getByRole("button", { name: "Edit user for row 12" }); expect(edit).toBeDisabled();
  fireEvent.click(screen.getByRole("checkbox", { name: "Select row 12" }));
  expect(screen.getByRole("button", { name: "Edit user for row 12" })).toBeEnabled();
  expect(screen.getByText("1 selected")).toBeInTheDocument();
  expect(screen.queryByText("1 row selected")).not.toBeInTheDocument();
  const footerEdit = screen.getByRole("button", { name: "Edit selected for 1 selected row" });
  expect(footerEdit).toHaveClass("MuiButton-outlined");
  expect(footerEdit).toHaveClass("MuiButton-colorError");
  expect(screen.getByRole("button", { name: "Delete selected for 1 selected row" })).toHaveClass("MuiButton-colorPrimary");
  fireEvent.click(footerEdit);
  expect(await within(screen.getByRole("dialog")).findByRole("textbox", { name: /^Name/ })).toHaveValue("Fresh Jane");
  expect(screen.getByRole("textbox", { name: /Username/ })).toHaveValue("fresh.jane");
  expect(screen.queryByRole("textbox", { name: "Profile image" })).not.toBeInTheDocument();
});
it("offers the shared avatar input when editing the verified owner's row", async () => {
  jest.spyOn(usersApi, "get").mockResolvedValue({ ...record, emailVerified: true });
  jest.spyOn(usersApi, "list").mockResolvedValue({ users: [record], total: 1 });
  mount({ actorId: record.id });
  fireEvent.click(await screen.findByRole("checkbox", { name: "Select row 12" }));
  fireEvent.click(screen.getByRole("button", { name: "Edit user for row 12" }));
  const dialog = within(screen.getByRole("dialog"));
  expect(await dialog.findByRole("textbox", { name: "Profile image" })).toBeInTheDocument();
  expect(dialog.getByRole("button", { name: "Find from web" })).toBeEnabled();
  expect(dialog.getByRole("button", { name: "Save changes" })).toBeDisabled();
  expect(dialog.queryByRole("button", { name: "Save avatar" })).not.toBeInTheDocument();
});
it("shows API failures with a retry control", async () => {
  const list = jest.spyOn(usersApi, "list").mockRejectedValueOnce(new Error("Permission denied")).mockResolvedValue({ users: [], total: 0 }); mount();
  expect(await screen.findByText("Permission denied")).toBeInTheDocument(); fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  await waitFor(() => expect(list).toHaveBeenCalledTimes(2)); expect(await screen.findByText("No users found.")).toBeInTheDocument();
});

it("requests the next page from the server instead of paginating a partial dataset locally", async () => {
  const list = jest.spyOn(usersApi, "list").mockResolvedValueOnce({ users: [record], total: 26 }).mockResolvedValue({ users: [{ ...record, id: "13", name: "Next user" }], total: 26 }); mount();
  await screen.findByText("Jane"); fireEvent.click(screen.getByRole("button", { name: "Next page" }));
  await waitFor(() => expect(list).toHaveBeenCalledWith(1, 25, "", [], [], expect.any(AbortSignal))); expect(await screen.findByText("Next user")).toBeInTheDocument();
});

it("loads role, account and profile details only after expanding the row", async () => {
  jest.spyOn(usersApi, "list").mockResolvedValue({ users: [record], total: 1 });
  const detail = jest.spyOn(usersApi, "detail").mockResolvedValue({ ...record, userRole: { id: 2, name: "Administrator", icon: "shield", color: "#3578ab" }, accounts: [{ id: "1", providerId: "google" }], profile: { firstName: "Jane", lastName: "Doe", phone: "012345678" } });
  mount(); await screen.findByText("Jane"); expect(detail).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Expand details for row 12" }));
  expect(await screen.findByText("Jane Doe")).toBeInTheDocument();
  expect(screen.getByText("Google")).toBeInTheDocument(); expect(screen.getByText("Administrator")).toBeInTheDocument();
});

it("restores Details and Selection to the left even with an older saved layout", async () => {
  localStorage.setItem("razeth:data-table:visual-state:v1:admin%2Fusers", JSON.stringify({ version: 1, columnPinning: { start: [], end: ["__dataTableExpansion"] } }));
  jest.spyOn(usersApi, "list").mockResolvedValue({ users: [record], total: 1 }); mount();
  const expand = await screen.findByRole("button", { name: "Expand details for row 12" });
  const row = expand.closest("tr")!;
  await waitFor(() => expect(row.children[0]).toContainElement(expand));
  expect(row.children[1]).toContainElement(screen.getByRole("checkbox", { name: "Select row 12" }));
  expect(screen.queryByRole("link", { name: "Open create page" })).not.toBeInTheDocument();
});

it("combines text and status filters using the shared i18n filter controls", async () => {
 const list = jest.spyOn(usersApi, "list").mockResolvedValue({ users: [record], total: 1 }); mount();
 const name = await screen.findByText("Jane");
 const tableElement = name.closest("table");
 if (!tableElement) throw new Error("User filters must belong to the user table");
 const table = within(tableElement);
 fireEvent.click(screen.getByRole("button", { name: "Show column filters" }));
 fireEvent.change(table.getByRole("textbox", { name: "Name" }), { target: { value: "Jane" } });
 fireEvent.mouseDown(table.getByRole("combobox", { name: "Status" }));
 fireEvent.click(screen.getByRole("option", { name: "Not banned" }));
 await waitFor(() => expect(list).toHaveBeenLastCalledWith(0, 25, "", expect.arrayContaining([{ id: "name", value: "Jane" }, { id: "banned", value: "false" }]), [], expect.any(AbortSignal)));
 expect(screen.getByRole("button", { name: "Hide column filters" })).toBeInTheDocument();
});

it("offers View details without selection and enables surface navigation only after selection", async () => {
  jest.spyOn(usersApi, "list").mockResolvedValue({ users: [record], total: 1 }); mount();
  const email = await screen.findByText("jane@example.com");
  const row = email.closest("tr")!;
  fireEvent.click(row);
  expect(mockPush).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "View details for row 12" }));
  expect(mockPush).toHaveBeenCalledWith("/admin/users/12");
  mockPush.mockClear();
  fireEvent.click(screen.getByRole("checkbox", { name: "Select row 12" }));
  expect(mockPush).not.toHaveBeenCalled();
  fireEvent.click(row);
  expect(mockPush).toHaveBeenCalledWith("/admin/users/12");
});

it("opens the selected user's detail page with a print request", async () => {
  jest.spyOn(usersApi, "list").mockResolvedValue({ users: [record], total: 1 });
  mount();
  const more = await screen.findByRole("button", { name: "More actions for row 12" });
  expect(more).toBeDisabled();
  fireEvent.click(screen.getByRole("checkbox", { name: "Select row 12" }));
  const selectedMore = screen.getByRole("button", { name: "More actions for row 12" });
  expect(selectedMore).toBeEnabled();
  fireEvent.click(selectedMore);
  fireEvent.click(await screen.findByRole("menuitem", { name: "Print details" }));
  expect(mockPush).toHaveBeenCalledWith("/admin/users/12?print=1");
});

it("requires row selection and confirmation before banning, then offers unban after refresh", async () => {
  jest.spyOn(usersApi, "canBan").mockResolvedValue(true);
  jest.spyOn(usersApi, "canRevokeSessions").mockResolvedValue(false);
  let banned = false;
  jest.spyOn(usersApi, "list").mockImplementation(() => Promise.resolve({ users: [{ ...record, banned }], total: 1 }));
  const ban = jest.spyOn(usersApi, "ban").mockImplementation(() => {
    banned = true;
    return Promise.resolve();
  });
  mount({ canBan: true });
  const more = await screen.findByRole("button", { name: "More actions for row 12" });
  expect(more).toBeDisabled();
  fireEvent.click(screen.getByRole("checkbox", { name: "Select row 12" }));
  fireEvent.click(screen.getByRole("button", { name: "More actions for row 12" }));
  fireEvent.click(await screen.findByRole("menuitem", { name: "Ban user" }));
  expect(ban).not.toHaveBeenCalled();
  const dialog = within(screen.getByRole("dialog"));
  fireEvent.change(dialog.getByRole("textbox", { name: "Ban reason (optional)" }), { target: { value: "Policy violation" } });
  await act(() => {
    fireEvent.click(dialog.getByRole("button", { name: "Ban user" }));
    return Promise.resolve();
  });
  expect(await screen.findByText("User banned.")).toBeInTheDocument();
  expect(ban).toHaveBeenCalledTimes(1);
  expect(ban).toHaveBeenCalledWith("12", "Policy violation");
  fireEvent.click(screen.getByRole("button", { name: "More actions for row 12" }));
  expect(await screen.findByRole("menuitem", { name: "Unban user" })).toBeInTheDocument();
  expect(screen.queryByRole("menuitem", { name: "Revoke sessions" })).not.toBeInTheDocument();
});
