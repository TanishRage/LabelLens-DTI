import { isIndianLabelAnalysis } from "@/lib/indian-label";
import { scanFromAnalysis } from "@/lib/scan-format";
import { getAuthenticatedSupabaseClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const { supabase, user, error: authError } = await getAuthenticatedSupabaseClient();
    if (authError) return Response.json({ error: "Your account could not be verified right now." }, { status: 503 });
    if (!user) return Response.json({ error: "Sign in to access your scan history." }, { status: 401 });

    const { data, error } = await supabase
      .from("product_scans")
      .select("id, created_at, extracted_text, corrected_text, analysis_result")
      .eq("user_id", user.id)
      .eq("scan_status", "completed")
      .order("created_at", { ascending: false });
    if (error) {
      console.error("Could not load LabelLens scan history.", error.code);
      return Response.json({ error: "Your scan history could not be loaded." }, { status: 503 });
    }
    const scans = data.map((row) => {
      if (!isIndianLabelAnalysis(row.analysis_result)) return null;
      return scanFromAnalysis(
        row.analysis_result,
        row.corrected_text,
        "Private product-label image",
        row.id,
        row.created_at,
        row.extracted_text,
      );
    });
    if (scans.some((scan) => scan === null)) {
      console.error("A saved LabelLens scan has an invalid analysis structure.");
      return Response.json({ error: "Some saved scan details could not be read." }, { status: 503 });
    }
    return Response.json({ scans }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Supabase scan history request failed.", error instanceof Error ? error.name : "UnknownError");
    return Response.json({ error: "Your scan history could not be loaded." }, { status: 503 });
  }
}
