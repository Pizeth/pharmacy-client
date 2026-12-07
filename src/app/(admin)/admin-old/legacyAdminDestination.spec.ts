import { legacyAdminDestination } from "./legacyAdminDestination";

it.each([
  ["", "/admin/users"],
  ["#/login", "/admin/users"],
  ["#/user?page=2", "/admin/users"],
  ["#/user/create", "/admin/users/create"],
  ["#/user/42", "/admin/users/edit/42"],
  ["#/user/42/show", "/admin/users/42"],
  ["#/user/%2e%2e/show", "/admin/users"],
  ["#//example.org", "/admin/users"],
])("redirects legacy fragment %s to %s", (hash, destination) => {
  expect(legacyAdminDestination(hash)).toBe(destination);
});
