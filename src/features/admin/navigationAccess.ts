import { createContext, useContext } from "react";
import { matchesNavRoute } from "@/configs/navConfig";

const destinationByPath = new Map([
  ["/admin/dashboard", "dashboard"],
  ["/admin/users", "users"],
  ["/admin/roles", "roles"],
  ["/admin/social-provider", "socialProviders"],
  ["/admin/i18n", "translations"],
  ["/admin/documents", "documents"],
]);

export const NavigationAccess = createContext<readonly string[]>([]);

export function useCanShowNavigationLink() {
  const destinations = useContext(NavigationAccess);
  return (href: string) => {
    if (!matchesNavRoute(href, "/admin")) return true;
    const destination = destinationByPath.get(href);
    return destination !== undefined && destinations.includes(destination);
  };
}
