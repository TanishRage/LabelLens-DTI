import { AuthForm } from "@/components/auth-form";
import { getAuthenticatedSupabaseClient } from "@/lib/supabase/server";
import { getSupabasePublicConfig } from "@/lib/supabase/config";
import { redirect } from "next/navigation";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[] }>;
}) {
  if (getSupabasePublicConfig()) {
    const { user, error } = await getAuthenticatedSupabaseClient();
    if (error) console.error("Could not check the current login session.", error.name);
    if (user) redirect("/dashboard");
  }

  const query = await searchParams;
  return <AuthForm mode="login" showCallbackError={query.error === "auth_callback"} />;
}
