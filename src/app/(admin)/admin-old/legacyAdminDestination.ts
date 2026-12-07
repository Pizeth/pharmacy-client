const usersPath = "/admin/users";

export function legacyAdminDestination(hash: string): string {
  const [path] = hash.split("?", 1);
  if (path === "#/user/create") return `${usersPath}/create`;

  const record = /^#\/user\/([1-9][0-9]*)(\/show)?$/.exec(path);
  if (!record) return usersPath;

  const [, id, show] = record;
  return show ? `${usersPath}/${id}` : `${usersPath}/edit/${id}`;
}
