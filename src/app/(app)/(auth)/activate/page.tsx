import { SignupCallback } from "@/components/auth/components/SignupCallback";
import { ActivationForm } from "@/components/auth/components/ActivationForm";

export default async function ActivatePage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { email, flow, error } = await searchParams;
  if (flow === "signup" && error === undefined) return <SignupCallback />;
  const initialEmail = typeof email === "string" ? email : "";
  return <ActivationForm key={initialEmail} initialEmail={initialEmail} failed={error !== undefined} />;
}
