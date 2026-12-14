import { getAuthenticatedSupabaseClient } from "@/lib/supabase/server";
import { summarizeServerError } from "@/lib/server-error-diagnostics";

type PreferencePayload = {
  dietaryPreferences: string[];
  vegetarian: boolean;
  vegan: boolean;
  avoidGluten: boolean;
  avoidLactose: boolean;
  monitoredIngredients: string[];
  allergenAlerts: boolean;
  dashboardSections: {
    statistics: boolean;
    history: boolean;
    scanShelf: boolean;
    suggestions: boolean;
  };
};

function isStringList(value: unknown, maximum: number, itemLength: number): value is string[] {
  return Array.isArray(value) &&
    value.length <= maximum &&
    value.every((item) => typeof item === "string" && item.trim().length > 0 && item.length <= itemLength);
}

function parsePreferences(value: unknown): PreferencePayload | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const preferences = value as Record<string, unknown>;
  const sections = preferences.dashboardSections;
  if (typeof sections !== "object" || sections === null || Array.isArray(sections)) return null;
  const dashboardSections = sections as Record<string, unknown>;
  if (!isStringList(preferences.dietaryPreferences, 20, 60) ||
    !isStringList(preferences.monitoredIngredients, 50, 40) ||
    typeof preferences.vegetarian !== "boolean" ||
    typeof preferences.vegan !== "boolean" ||
    typeof preferences.avoidGluten !== "boolean" ||
    typeof preferences.avoidLactose !== "boolean" ||
    typeof preferences.allergenAlerts !== "boolean" ||
    !["statistics", "history", "scanShelf", "suggestions"].every((key) => typeof dashboardSections[key] === "boolean")) return null;

  return {
    dietaryPreferences: preferences.dietaryPreferences,
    vegetarian: preferences.vegetarian,
    vegan: preferences.vegan,
    avoidGluten: preferences.avoidGluten,
    avoidLactose: preferences.avoidLactose,
    monitoredIngredients: preferences.monitoredIngredients,
    allergenAlerts: preferences.allergenAlerts,
    dashboardSections: {
      statistics: dashboardSections.statistics as boolean,
      history: dashboardSections.history as boolean,
      scanShelf: dashboardSections.scanShelf as boolean,
      suggestions: dashboardSections.suggestions as boolean,
    },
  };
}

function errorResponse(status: number, message: string) {
  return Response.json({ error: message }, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function GET() {
  try {
    const { supabase, user, error: authError } = await getAuthenticatedSupabaseClient();
    if (authError) {
      console.error("Could not verify the LabelLens profile session.", summarizeServerError(authError));
      return errorResponse(503, "Your account could not be verified right now.");
    }
    if (!user) return errorResponse(401, "Sign in to access your account.");

    const [profileResult, preferencesResult] = await Promise.all([
      supabase.from("profiles").select("full_name, email").eq("id", user.id).maybeSingle(),
      supabase.from("user_preferences").select("*").eq("user_id", user.id).maybeSingle(),
    ]);
    if (profileResult.error || preferencesResult.error) {
      if (profileResult.error) console.error("Could not load LabelLens profile row.", summarizeServerError(profileResult.error));
      if (preferencesResult.error) console.error("Could not load LabelLens preferences row.", summarizeServerError(preferencesResult.error));
      return errorResponse(503, "Your account details could not be loaded.");
    }

    const row = preferencesResult.data;
    return Response.json({
      id: user.id,
      email: user.email ?? "",
      fullName: profileResult.data?.full_name ?? user.user_metadata.full_name ?? "",
      preferences: row ? {
        dietaryPreferences: row.dietary_preferences,
        vegetarian: row.vegetarian,
        vegan: row.vegan,
        avoidGluten: row.avoid_gluten,
        avoidLactose: row.avoid_lactose,
        monitoredIngredients: row.ingredients_to_avoid,
        allergenAlerts: row.allergen_preferences?.alerts !== false,
        dashboardSections: row.dashboard_sections,
      } : null,
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Supabase profile request failed.", summarizeServerError(error));
    return errorResponse(503, "Your account details could not be loaded.");
  }
}

export async function PUT(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return errorResponse(400, "The profile update could not be read.");
  }
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    return errorResponse(400, "The profile update is invalid.");
  }
  const data = payload as Record<string, unknown>;
  const preferences = parsePreferences(data.preferences);
  const fullName = data.fullName;
  if (!preferences || (fullName !== undefined && (typeof fullName !== "string" || fullName.trim().length > 100))) {
    return errorResponse(400, "Review the profile details and preferences, then try again.");
  }

  try {
    const { supabase, user, error: authError } = await getAuthenticatedSupabaseClient();
    if (authError) {
      console.error("Could not verify the LabelLens profile update session.", summarizeServerError(authError));
      return errorResponse(503, "Your account could not be verified right now.");
    }
    if (!user) return errorResponse(401, "Sign in to update your account.");

    if (fullName !== undefined) {
      const { error } = await supabase.from("profiles").update({ full_name: fullName.trim(), updated_at: new Date().toISOString() }).eq("id", user.id);
      if (error) {
        console.error("Could not save LabelLens profile details.", summarizeServerError(error));
        return errorResponse(503, "Your profile details could not be saved.");
      }
    }
    const { error } = await supabase.from("user_preferences").upsert({
      user_id: user.id,
      dietary_preferences: preferences.dietaryPreferences,
      ingredients_to_avoid: preferences.monitoredIngredients,
      allergen_preferences: { alerts: preferences.allergenAlerts },
      vegetarian: preferences.vegetarian,
      vegan: preferences.vegan,
      avoid_gluten: preferences.avoidGluten,
      avoid_lactose: preferences.avoidLactose,
      dashboard_sections: preferences.dashboardSections,
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" });
    if (error) {
      console.error("Could not save LabelLens preferences.", summarizeServerError(error));
      return errorResponse(503, "Your preferences could not be saved.");
    }
    return Response.json({ saved: true }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Supabase profile update failed.", summarizeServerError(error));
    return errorResponse(503, "Your profile could not be saved.");
  }
}
