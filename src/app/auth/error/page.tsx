import { redirect } from "next/navigation";
import { createOAuthErrorLoginRedirect } from "@/lib/auth/oauthError";

export default async function AuthErrorPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  redirect(createOAuthErrorLoginRedirect(
    typeof params.callbackUrl === "string" ? params.callbackUrl : undefined,
    typeof params.error === "string" ? params.error : undefined,
  ));
}
