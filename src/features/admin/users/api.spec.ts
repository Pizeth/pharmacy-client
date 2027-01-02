import { randomUUID } from "node:crypto";
import { editUserInputSchema, usersApi, userSchema } from "./api";
import { authClient } from "@/lib/auth-client";
import { API_URL } from "@/types/constants";
jest.mock("@/lib/auth-client", () => ({ authClient: { admin: { createUser: jest.fn(), updateUser: jest.fn() } } }));
const originalFetch = global.fetch;
afterEach(() => { global.fetch = originalFetch; jest.restoreAllMocks(); });
it("sends the validated username through Better Auth's additional data", async () => {
 const user = { id: "12", name: "Jane", email: "jane@example.com" };
 const create = jest.mocked(authClient.admin.createUser).mockResolvedValue({ data: { user }, error: null } as Awaited<ReturnType<typeof authClient.admin.createUser>>);
 await usersApi.save("create", { name: "Jane", username: "Jane1", email: user.email, password: "12345678" });
 expect(create).toHaveBeenCalledWith({ name: "Jane", email: user.email, password: "12345678", data: { username: "jane1", displayUsername: "Jane1" } });
});
it("shows a readable not-found message for an empty detail response", async () => {
 global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => null } as Response);
 await expect(usersApi.detail("123")).rejects.toThrow("User not found.");
});
it("rejects an invalid upload record ID before making a request", async () => {
 const fetch = jest.fn();
 global.fetch = fetch;
 await expect(usersApi.uploadInitialAvatar("..", new File(["avatar"], "avatar.png"))).rejects.toThrow("Invalid user ID.");
 expect(fetch).not.toHaveBeenCalled();
});
it("pins the initial avatar upload to the configured API origin and refuses redirects", async () => {
 const fetch = jest.fn<Promise<Response>, Parameters<typeof global.fetch>>().mockResolvedValue({ ok: true } as Response);
 global.fetch = fetch;
 await usersApi.uploadInitialAvatar("12", new File(["avatar"], "avatar.png"));
 const [request, options] = fetch.mock.calls[0];
 expect(String(request)).toBe(`${new URL(API_URL).origin}/api/account/settings/admin/users/12/initial-avatar`);
 expect(options).toMatchObject({ method: "PATCH", credentials: "include", redirect: "error" });
});
it("passes an optional HTTPS avatar URL to Better Auth without uploading a file", async () => {
 const image = "https://images.example.com/avatar.png";
 const user = { id: "12", name: "Jane", email: "jane@example.com", image };
 const create = jest.mocked(authClient.admin.createUser).mockResolvedValue({ data: { user }, error: null } as Awaited<ReturnType<typeof authClient.admin.createUser>>);
 const input = { name: user.name, username: "Jane1", email: user.email, password: randomUUID() };
 await expect(usersApi.save("create", input, undefined, image)).resolves.toMatchObject({ image });
 expect(create).toHaveBeenLastCalledWith(expect.objectContaining({ data: { username: "jane1", displayUsername: "Jane1", image } }));
 await expect(usersApi.save("create", input, undefined, "data:image/png;base64,AA==")).rejects.toThrow();
 await expect(usersApi.save("create", input, undefined, "https://name:password@images.example.com/avatar.png")).rejects.toThrow();
});
it("omits unchanged unique fields from a name-only update", async () => {
 const user = { id: "12", name: "Jane", username: "jane1", email: "jane@example.com" };
 const update = jest.mocked(authClient.admin.updateUser).mockResolvedValue({
   data: { ...user, name: "Jane Doe" }, error: null,
 } as Awaited<ReturnType<typeof authClient.admin.updateUser>>);
 await usersApi.save("edit", { name: "Jane Doe", username: user.username, email: user.email, password: "" }, user);
 expect(update).toHaveBeenCalledWith({ userId: "12", data: { name: "Jane Doe" } });
});
it("updates only the display username when capitalization changes", async () => {
 const user = userSchema.parse({ id: "12", name: "Jane", username: "jane1", displayUsername: "Jane1", email: "jane@example.com" });
 const update = jest.mocked(authClient.admin.updateUser).mockResolvedValue({
   data: { ...user, displayUsername: "JANE1" }, error: null,
 } as Awaited<ReturnType<typeof authClient.admin.updateUser>>);
 await usersApi.save("edit", { name: user.name, username: "JANE1", email: user.email, password: "" }, user);
 expect(update).toHaveBeenCalledWith({ userId: "12", data: { displayUsername: "JANE1" } });
});
it("sends combined filters and sorting through the shared server-query contract", async () => {
 const fetch = jest.fn<Promise<Response>, Parameters<typeof global.fetch>>().mockResolvedValue({ ok: true, json: async () => ({ users: [], total: 0 }) } as Response);
 global.fetch = fetch;
 await usersApi.list(2, 25, " Jane ", [{ id: "name", value: "Jane" }, { id: "role", value: "2" }, { id: "banned", value: "false" }], [{ id: "email", desc: true }]);
 const [url, init] = fetch.mock.calls[0];
 expect(String(url)).toContain("/api/v1/users/query"); expect(init?.method).toBe("POST");
 expect(JSON.parse(String(init?.body))).toEqual({ page: 3, pageSize: 25, search: { term: "Jane" }, sorting: [{ field: "email", direction: "desc" }], filters: [{ field: "name", operator: "contains", value: "Jane" }, { field: "role", operator: "equals", value: 2 }, { field: "banned", operator: "equals", value: false }] });
});

it("retains safe account timestamps and ban metadata for dedicated details", () => {
 const data = userSchema.parse({ id: 12, name: "Jane", email: "jane@example.com", createdAt: new Date("2026-10-27T00:00:00Z"), updatedAt: "2026-10-28T00:00:00Z", banReason: "Review required", banExpires: null, passwordHash: "must-not-be-returned" });
 expect(data).toMatchObject({ createdAt: "2026-10-27T00:00:00.000Z", updatedAt: "2026-10-28T00:00:00Z", banReason: "Review required", banExpires: null });
 expect(data).not.toHaveProperty("passwordHash");
});

it("allows a stored legacy username only when it is unchanged", () => {
  const record = userSchema.parse({ id: "12", name: "Jane", username: "jane-doe", email: "jane@example.com" });
  const schema = editUserInputSchema(record);
  const input = { ...record, name: "Jane Doe", password: "" };
  expect(schema.safeParse(input).success).toBe(true);
  expect(schema.safeParse({ ...input, username: "new-name" }).success).toBe(false);
});
