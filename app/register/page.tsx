import { AuthForm } from "@/components/auth-form";
import { getAuthenticatedSupabaseClient } from "@/lib/supabase/server";
import { getSupabasePublicConfig } from "@/lib/supabase/config";
import { redirect } from "next/navigation";

export default async function RegisterPage() {
  if (getSupabasePublicConfig()) {
    const { user, error } = await getAuthenticatedSupabaseClient();
    if (error) console.error("Could not check the current registration session.", error.name);
    if (user) redirect("/dashboard");
  }

  return <AuthForm mode="register" />;
}
