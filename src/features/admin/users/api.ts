import type { ColumnFiltersState, SortingState } from "@tanstack/table-core";
import { z } from "zod";
import { API_URL, TOKEN_KEY } from "@/types/constants";
import { authClient } from "@/lib/auth-client";
import { registerSchema } from "@/schema/auth.schema";
const optionalDate = z.union([z.string(), z.date().transform(value => value.toISOString())]).nullish();
export const userSchema = z.object({ createdAt: optionalDate, updatedAt: optionalDate, banReason: z.string().nullish(), banExpires: optionalDate, id: z.coerce.string(), name: z.string(), email: z.string(), role: z.string().nullish(), banned: z.boolean().nullish(), isLinked: z.boolean().nullish(), emailVerified: z.boolean().optional(), image: z.string().nullish(), roleId: z.number().nullish(), username: z.string().nullish(), displayUsername: z.string().nullish() });
export const roleSchema = z.object({ id: z.number(), name: z.string(), description: z.string().nullish(), icon: z.string().nullish(), color: z.string().nullish() });
export type UserRole = z.infer<typeof roleSchema>;
export const userDetailSchema = userSchema.extend({
  userRole: roleSchema.nullish(),
  profile: z.object({ firstName: z.string(), lastName: z.string(), phone: z.string().nullish(), email: z.string().nullish(), bio: z.string().nullish() }).nullish(),
  accounts: z.array(z.object({ id: z.coerce.string(), providerId: z.string(), createdAt: z.string().optional() })).default([]),
});
export type AdminUserDetail = z.infer<typeof userDetailSchema>;
async function displayRequest<T>(path: string, schema: z.ZodType<T>, signal?: AbortSignal, payload?: unknown): Promise<T> {
  const token = sessionStorage.getItem(TOKEN_KEY);
  const origin = API_URL.replace(/\/(?:api(?:\/v1)?)?\/?$/, "").replace(/\/$/, "");
  const response = await fetch(`${origin}/api/v1/users/${path}`, { signal, credentials: "include", ...(payload ? { method: "POST", body: JSON.stringify(payload) } : {}), headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) } });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body && typeof body === "object" && "message" in body && typeof body.message === "string" ? body.message : "Could not load user details.");
    const data = body && typeof body === "object" && "data" in body ? body.data : body;
    if (data == null && path.endsWith("/admin-detail")) throw new Error("User not found.");
    return schema.parse(data);
}
export type AdminUser = z.infer<typeof userSchema>;
export type UserMode = "create" | "edit" | "delete";
export const userInputSchema = z.object({
  name: registerSchema.shape.name,
  username: z.union([registerSchema.shape.username, z.literal("")]).default(""),
  email: registerSchema.shape.email,
  password: z.string(),
});
export const createUserInputSchema = userInputSchema.extend({
  username: registerSchema.shape.username,
  password: z.string().min(8, "Use a password with at least 8 characters.").max(128),
});
export function editUserInputSchema(record?: AdminUser) {
  const storedUsername = record?.displayUsername ?? record?.username;
  return storedUsername
    ? userInputSchema.extend({ username: z.union([z.literal(storedUsername), userInputSchema.shape.username]) })
    : userInputSchema;
}
export type AdminUserInput = z.infer<typeof userInputSchema>;
const avatarApiOrigin = new URL(API_URL).origin;
export const avatarUrlSchema = z.url({ protocol: /^https?$/ }).pipe(z.string().refine(value => {
  const url = new URL(value);
  return !url.username && !url.password && (url.protocol === "https:" || url.origin === avatarApiOrigin);
}, "Enter a valid HTTPS image URL without credentials."));
function unwrap<T>(result: { data: T; error: null } | { data: null; error: { message?: string } }): NonNullable<T> {
  if (result.error) throw new Error(result.error.message || "User request failed.");
  if (result.data == null) throw new Error("The server returned an empty response.");
  return result.data as NonNullable<T>;
}
export const usersApi = {
  async canBan() {
    return unwrap(await authClient.admin.hasPermission({ permissions: { user: ["ban"] } })).success;
  },
  async canRevokeSessions() {
    return unwrap(await authClient.admin.hasPermission({ permissions: { session: ["revoke"] } })).success;
  },
  async ban(id: string, reason: string) {
    unwrap(await authClient.admin.banUser({ userId: id, banReason: reason.trim() || undefined }));
  },
  async unban(id: string) {
    unwrap(await authClient.admin.unbanUser({ userId: id }));
  },
  async revokeSessions(id: string) {
    unwrap(await authClient.admin.revokeUserSessions({ userId: id }));
  },
  async uploadInitialAvatar(userId: string, file: File) {
    const id = Number(userId);
    if (!Number.isInteger(id) || id < 1 || id > 2147483647 || String(id) !== userId) {
      throw new Error("Invalid user ID.");
    }
    const body = new FormData();
    body.append("avatar", file);
    const token = sessionStorage.getItem(TOKEN_KEY);
    let response: Response;
    try {
      const endpoint = new URL(API_URL);
      endpoint.pathname = `/api/account/settings/admin/users/${id}/initial-avatar`;
      endpoint.search = "";
      endpoint.hash = "";
      response = await fetch(endpoint, {
        method: "PATCH",
        credentials: "include",
        redirect: "error",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body,
      });
    } catch (cause) {
      throw new Error("The account was created. Choose another avatar, retry, or continue without uploading.", { cause });
    }
    if (!response.ok) {
      const detail = await response.json().catch(() => null) as { message?: unknown } | null;
      const message = typeof detail?.message === "string" ? detail.message : `Avatar upload returned HTTP ${response.status}.`;
      throw new Error(`The account was created. ${message}`);
    }
  },
  roles: (signal?: AbortSignal) => displayRequest("admin-roles", z.array(roleSchema), signal),
  detail: (id: string, signal?: AbortSignal) => displayRequest(`${encodeURIComponent(id)}/admin-detail`, userDetailSchema, signal),
  async list(pageIndex: number, pageSize: number, search: string, filters: ColumnFiltersState = [], sorting: SortingState = [], signal?: AbortSignal) {
    const query = {
      page: pageIndex + 1, pageSize,
      sorting: sorting.map(item => ({ field: item.id, direction: item.desc ? "desc" : "asc" })),
      filters: filters.filter(item => item.value !== "" && item.value != null).map(item => ({
        field: item.id, operator: item.id === "role" || item.id === "banned" ? "equals" : "contains",
        value: item.id === "role" ? Number(item.value) : item.id === "banned" ? item.value === "true" || item.value === true : item.value,
      })),
      ...(search.trim() ? { search: { term: search.trim() } } : {}),
    };
    return displayRequest("query", z.object({ users: z.array(userSchema), total: z.number().int().nonnegative() }), signal, query);
  },
  async get(id: string) { return userSchema.parse(unwrap(await authClient.admin.getUser({ query: { id } }))); },
  async save(mode: UserMode, input: AdminUserInput, record?: AdminUser, avatarUrl?: string) {
    if (mode === "delete") {
      if (!record) throw new Error("User not found.");
      unwrap(await authClient.admin.removeUser({ userId: record.id })); return record;
    }
    const fields = (mode === "create" ? createUserInputSchema : editUserInputSchema(record)).parse(input);
    if (mode === "create") {
      const { username, ...identity } = fields;
      const image = avatarUrl ? avatarUrlSchema.parse(avatarUrl) : undefined;
      const data = unwrap(await authClient.admin.createUser({
        ...identity,
        data: { username: username.toLowerCase(), displayUsername: username, ...(image ? { image } : {}) },
      }));
      return userSchema.parse(data.user);
    }
    if (!record) throw new Error("User not found.");
    const username = fields.username?.toLowerCase();
    const displayUsername = record.displayUsername ?? record.username;
    const changes = {
      ...(fields.name !== record.name ? { name: fields.name } : {}),
      ...(fields.email.toLowerCase() !== record.email.toLowerCase() ? { email: fields.email } : {}),
      ...(username && username !== record.username?.toLowerCase() ? { username } : {}),
      ...(username && fields.username !== displayUsername ? { displayUsername: fields.username } : {}),
    };
    if (Object.keys(changes).length === 0) return record;
    return userSchema.parse(unwrap(await authClient.admin.updateUser({ userId: record.id, data: changes })));
  },
};
