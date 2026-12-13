import { getAuthenticatedSupabaseClient } from "@/lib/supabase/server";

type RouteContext = { params: Promise<{ scanId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { scanId } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(scanId)) {
    return Response.json({ error: "The scan identifier is invalid." }, { status: 400 });
  }
  try {
    const { supabase, user, error: authError } = await getAuthenticatedSupabaseClient();
    if (authError) return Response.json({ error: "Your account could not be verified right now." }, { status: 503 });
    if (!user) return Response.json({ error: "Sign in to retrieve a scan image." }, { status: 401 });

    const { data: scan, error } = await supabase
      .from("product_scans")
      .select("original_image_path")
      .eq("id", scanId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (error) {
      console.error("Could not retrieve the private scan image path.", error.code);
      return Response.json({ error: "The product image could not be retrieved." }, { status: 503 });
    }
    if (!scan?.original_image_path) return Response.json({ error: "No image is stored for this scan." }, { status: 404 });

    const { data, error: storageError } = await supabase.storage
      .from("product-labels")
      .createSignedUrl(scan.original_image_path, 60);
    if (storageError || !data?.signedUrl) {
      console.error("Could not create a temporary private image link.", storageError?.name ?? "MissingSignedUrl");
      return Response.json({ error: "The product image could not be retrieved." }, { status: 503 });
    }
    return Response.json({ signedUrl: data.signedUrl, expiresIn: 60 }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Supabase private image retrieval failed.", error instanceof Error ? error.name : "UnknownError");
    return Response.json({ error: "The product image could not be retrieved." }, { status: 503 });
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { scanId } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(scanId)) {
    return Response.json({ error: "The scan identifier is invalid." }, { status: 400 });
  }

  try {
    const { supabase, user, error: authError } = await getAuthenticatedSupabaseClient();
    if (authError) return Response.json({ error: "Your account could not be verified right now." }, { status: 503 });
    if (!user) return Response.json({ error: "Sign in to delete a scan." }, { status: 401 });

    const { data: imagePath, error } = await supabase.rpc("labellens_delete_scan", { p_scan_id: scanId });
    if (error) {
      if (error.code === "P0002") return Response.json({ error: "That scan was not found." }, { status: 404 });
      console.error("Could not delete LabelLens scan.", error.code);
      return Response.json({ error: "The scan could not be deleted." }, { status: 503 });
    }
    if (imagePath) {
      const { error: storageError } = await supabase.storage.from("product-labels").remove([imagePath]);
      if (storageError) {
        console.error("Scan was deleted but private image cleanup failed.", storageError.name);
        return Response.json({ deleted: true, warning: "The scan was deleted, but its private image could not be removed. Contact support to clean up the stored file." });
      }
    }
    return Response.json({ deleted: true });
  } catch (error) {
    console.error("Supabase scan deletion request failed.", error instanceof Error ? error.name : "UnknownError");
    return Response.json({ error: "The scan could not be deleted." }, { status: 503 });
  }
}
