import { isIndianLabelAnalysis } from "@/lib/indian-label";
import { scanFromAnalysis } from "@/lib/scan-format";
import { getAuthenticatedSupabaseClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const { supabase, user, error: authError } = await getAuthenticatedSupabaseClient();
    if (authError) return Response.json({ error: "Your account could not be verified right now." }, { status: 503 });
    if (!user) return Response.json({ error: "Sign in to access your scan history." }, { status: 401 });

    const { data: scans, error } = await supabase
      .from("scans")
      .select("id, created_at, extracted_text, corrected_text")
      .eq("user_id", user.id)
      .eq("scan_status", "completed")
      .order("created_at", { ascending: false });
    if (error) {
      console.error("Could not load LabelLens scan history.", error.code);
      return Response.json({ error: "Your scan history could not be loaded." }, { status: 503 });
    }
    if (scans.length === 0) {
      return Response.json({ scans: [] }, { headers: { "Cache-Control": "private, no-store" } });
    }

    const { data: analyses, error: analysisError } = await supabase
      .from("analysis_results")
      .select("scan_id, result")
      .eq("user_id", user.id)
      .in("scan_id", scans.map((scan) => scan.id));
    if (analysisError) {
      console.error("Could not load LabelLens analysis results.", analysisError.code);
      return Response.json({ error: "Your scan history could not be loaded." }, { status: 503 });
    }
    const analysisByScan = new Map(analyses.map((analysis) => [analysis.scan_id, analysis.result]));
    const formattedScans = scans.map((row) => {
      const analysis = analysisByScan.get(row.id);
      if (!isIndianLabelAnalysis(analysis)) return null;
      return scanFromAnalysis(
        analysis,
        row.corrected_text,
        "Private product-label image",
        row.id,
        row.created_at,
        row.extracted_text,
      );
    });
    if (formattedScans.some((scan) => scan === null)) {
      console.error("A saved LabelLens scan has an invalid analysis structure.");
      return Response.json({ error: "Some saved scan details could not be read." }, { status: 503 });
    }
    return Response.json({ scans: formattedScans }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Supabase scan history request failed.", error instanceof Error ? error.name : "UnknownError");
    return Response.json({ error: "Your scan history could not be loaded." }, { status: 503 });
  }
}
