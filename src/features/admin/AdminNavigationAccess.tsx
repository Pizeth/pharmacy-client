"use client";

import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { authClient } from "@/lib/auth-client";
import { API_URL, TOKEN_KEY } from "@/types/constants";
import { NavigationAccess } from "./navigationAccess";

const responseSchema = z.object({ data: z.array(z.string()) });
const apiBase = API_URL.endsWith("/") ? API_URL.slice(0, -1) : API_URL;
const apiSuffix = ["/api/v1", "/api"].find(suffix => apiBase.endsWith(suffix));
const apiRoot = apiSuffix ? apiBase.slice(0, -apiSuffix.length) : apiBase;
const endpoint = `${apiRoot}/api/v1/authorization/admin-navigation`;

async function fetchDestinations(signal: AbortSignal) {
  const token = sessionStorage.getItem(TOKEN_KEY);
  const response = await fetch(endpoint, {
    signal,
    credentials: "include",
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (!response.ok) throw new Error(`Admin navigation request failed (${response.status})`);
  return responseSchema.parse(await response.json()).data;
}
export function AdminNavigationAccess({ children }: { children: ReactNode }) {
  const { data: session, isPending } = authClient.useSession();
  const access = useQuery({
    queryKey: ["admin-navigation", session?.user.id, session?.session.id],
    queryFn: ({ signal }) => fetchDestinations(signal),
    enabled: Boolean(session) && !isPending,
    retry: false,
    refetchOnWindowFocus: true,
    refetchInterval: 30_000,
  });
  return <NavigationAccess.Provider value={session && !isPending && access.isSuccess ? access.data : []}>
    {children}
  </NavigationAccess.Provider>;
}
