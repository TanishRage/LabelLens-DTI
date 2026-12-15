import { analyzeIndianLabel, InvalidGeminiResponseError, type AnalysisPreferences } from "@/lib/gemini-analysis";
import { ApiError } from "@google/genai";
import { getSupabasePublicConfig } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { summarizeServerError } from "@/lib/server-error-diagnostics";

export const runtime = "nodejs";
export const maxDuration = 300;

const maxRequestBytes = 5 * 1024 * 1024;
const maxImageBytes = 3 * 1024 * 1024;
const maxOcrCharacters = 25_000;
const acceptedImageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

function errorResponse(code: string, message: string, status: number) {
  return Response.json({ error: { code, message } }, { status, headers: { "Cache-Control": "private, no-store" } });
}

function hasValidImageSignature(type: string, bytes: Buffer) {
  if (type === "image/jpeg") return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (type === "image/png") return bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (type === "image/webp") return bytes.length >= 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
  return false;
}

function parsePreferences(value: FormDataEntryValue | null): AnalysisPreferences | null {
  if (typeof value !== "string" || value.length > 4_000) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return null;
  const preferences = parsed as Record<string, unknown>;
  if (!Array.isArray(preferences.dietaryPreferences) ||
    !preferences.dietaryPreferences.every((item) => typeof item === "string" && item.length <= 60) ||
    !Array.isArray(preferences.monitoredIngredients) ||
    !preferences.monitoredIngredients.every((item) => typeof item === "string" && item.length <= 60) ||
    typeof preferences.vegetarian !== "boolean" ||
    typeof preferences.vegan !== "boolean" ||
    typeof preferences.avoidGluten !== "boolean" ||
    typeof preferences.avoidLactose !== "boolean") return null;
  return {
    dietaryPreferences: preferences.dietaryPreferences,
    vegetarian: preferences.vegetarian,
    vegan: preferences.vegan,
    avoidGluten: preferences.avoidGluten,
    avoidLactose: preferences.avoidLactose,
    monitoredIngredients: preferences.monitoredIngredients,
  };
}

export async function POST(request: Request) {
  let supabaseEnabled: boolean;
  try {
    supabaseEnabled = getSupabasePublicConfig() !== null;
  } catch (error) {
    console.error("Supabase public configuration is invalid.", summarizeServerError(error));
    return errorResponse("SUPABASE_CONFIGURATION_INVALID", "Authentication and private scan storage are not configured correctly.", 503);
  }
  if (!supabaseEnabled) {
    console.error("Supabase public configuration is incomplete.", {
      hasUrl: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL),
      hasPublishableKey: Boolean(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY),
      hasAnonKey: Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
    });
    return errorResponse("SUPABASE_NOT_CONFIGURED", "Authentication and private scan storage must be configured before analysis is enabled.", 503);
  }

  let supabase: Awaited<ReturnType<typeof createSupabaseServerClient>> | null = null;
  let userId: string | null = null;
  if (supabaseEnabled) {
    try {
      supabase = await createSupabaseServerClient();
      const { data, error } = await supabase.auth.getUser();
      if (error) {
        console.error("Could not verify the scan session.", summarizeServerError(error));
        return errorResponse("AUTH_UNAVAILABLE", "Your account could not be verified right now.", 503);
      }
      if (!data.user) return errorResponse("AUTH_REQUIRED", "Sign in before analyzing a product label.", 401);
      userId = data.user.id;
    } catch (error) {
      console.error("Could not verify the scan session.", summarizeServerError(error));
      return errorResponse("AUTH_UNAVAILABLE", "Your account could not be verified right now.", 503);
    }
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > maxRequestBytes) {
    return errorResponse("REQUEST_TOO_LARGE", "The prepared label image is too large. Try a smaller image.", 413);
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return errorResponse("INVALID_REQUEST", "The scan request could not be read. Please upload the label again.", 400);
  }

  const image = formData.get("image");
  if (!(image instanceof Blob) || !acceptedImageTypes.has(image.type)) {
    return errorResponse("INVALID_IMAGE", "Upload a valid JPG, PNG, or WEBP product-label image.", 400);
  }
  if (image.size === 0 || image.size > maxImageBytes) {
    return errorResponse("INVALID_IMAGE_SIZE", "The prepared image must be smaller than 3 MB.", 413);
  }

  const ocrText = formData.get("ocrText");
  if (typeof ocrText !== "string" || ocrText.length > maxOcrCharacters) {
    return errorResponse("INVALID_OCR_TEXT", "The corrected label text is invalid or too long.", 400);
  }
  const originalOcrText = formData.get("originalOcrText");
  if (originalOcrText !== null && (typeof originalOcrText !== "string" || originalOcrText.length > maxOcrCharacters)) {
    return errorResponse("INVALID_OCR_TEXT", "The original OCR text is invalid or too long.", 400);
  }
  const confidenceValue = Number(formData.get("ocrConfidence"));
  if (!Number.isFinite(confidenceValue) || confidenceValue < 0 || confidenceValue > 100) {
    return errorResponse("INVALID_OCR_CONFIDENCE", "The OCR confidence value is invalid. Read the label again.", 400);
  }

  const preferences = parsePreferences(formData.get("preferences"));
  if (!preferences) {
    return errorResponse("INVALID_PREFERENCES", "The dietary preferences could not be read. Please review your profile settings.", 400);
  }

  const bytes = Buffer.from(await image.arrayBuffer());
  if (!hasValidImageSignature(image.type, bytes)) {
    return errorResponse("INVALID_IMAGE", "The uploaded file does not match its image format.", 400);
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    console.error("Gemini analysis is disabled because GEMINI_API_KEY is missing from the server environment.");
    return errorResponse("AI_NOT_CONFIGURED", "Gemini is not configured on the server. Add GEMINI_API_KEY to the server environment.", 503);
  }

  let scanId: string | null = null;
  if (supabase && userId) {
    let rateData: unknown;
    try {
      const { data, error } = await supabase.rpc("labellens_consume_rate_limit", { p_action: "analyze" });
      if (error) {
        console.error("Could not apply the account analysis rate limit.", summarizeServerError(error));
        return errorResponse("RATE_LIMIT_UNAVAILABLE", "Label analysis is temporarily unavailable. Please try again shortly.", 503);
      }
      rateData = data;
    } catch (error) {
      console.error("Could not apply the account analysis rate limit.", summarizeServerError(error));
      return errorResponse("RATE_LIMIT_UNAVAILABLE", "Label analysis is temporarily unavailable. Please try again shortly.", 503);
    }
    const limit = Array.isArray(rateData) ? rateData[0] : null;
    if (typeof limit !== "object" || limit === null || typeof limit.allowed !== "boolean") {
      console.error("The account analysis rate limit returned an invalid response shape.");
      return errorResponse("RATE_LIMIT_UNAVAILABLE", "Label analysis is temporarily unavailable. Please try again shortly.", 503);
    }
    if (!limit.allowed) {
      const retryAfter = typeof limit.retry_after_seconds === "number" ? limit.retry_after_seconds : 900;
      return Response.json(
        { error: { code: "RATE_LIMITED", message: "You’ve reached the current scan limit. Please try again later." } },
        { status: 429, headers: { "Retry-After": String(retryAfter), "Cache-Control": "private, no-store" } },
      );
    }
    scanId = crypto.randomUUID();
  }

  let analysis: Awaited<ReturnType<typeof analyzeIndianLabel>>;
  try {
    analysis = await analyzeIndianLabel({
      apiKey,
      image: { mimeType: image.type, base64: bytes.toString("base64") },
      ocrText,
      ocrConfidence: confidenceValue,
      preferences,
    });
  } catch (error) {
    if (error instanceof InvalidGeminiResponseError) {
      return errorResponse("INVALID_AI_RESPONSE", "Gemini returned an incomplete label analysis. Please try again or review the label manually.", 502);
    }
    if (error instanceof ApiError) {
      if ([401, 403, 404].includes(error.status) ||
        (error.status === 400 && /api.?key.*(?:invalid|not valid)|invalid api.?key/i.test(error.message))) {
        console.error("Gemini rejected the server API key or model configuration.", {
          ...summarizeServerError(error),
          model: process.env.GEMINI_MODEL?.trim() || "default",
        });
        return errorResponse("GEMINI_CONFIGURATION_INVALID", "Gemini rejected its server configuration. Verify GEMINI_API_KEY and GEMINI_MODEL.", 503);
      }
      if (error.status === 429) {
        console.error("Gemini rate limit was reached.", summarizeServerError(error));
        return errorResponse("GEMINI_RATE_LIMITED", "Gemini is temporarily rate-limited. Please try again shortly.", 503);
      }
    }
    console.error("Gemini label analysis failed.", summarizeServerError(error));
    return errorResponse("AI_ANALYSIS_FAILED", "Gemini could not analyze this label right now. Please try again.", 502);
  }
  if (!supabase || !userId || !scanId) return Response.json({ analysis }, { headers: { "Cache-Control": "private, no-store" } });

  const imagePath = `${userId}/${scanId}/label.${image.type === "image/png" ? "png" : image.type === "image/webp" ? "webp" : "jpg"}`;
  let imageUploaded = false;
  try {
    const { error: uploadError } = await supabase.storage
      .from("product-labels")
      .upload(imagePath, bytes, { contentType: image.type, upsert: false });
    if (uploadError) {
      console.error("Could not store the private product label image.", summarizeServerError(uploadError));
      return errorResponse("IMAGE_STORAGE_FAILED", "Analysis completed, but the private label image could not be stored. Please retry.", 503);
    }
    imageUploaded = true;

    const { error: saveError } = await supabase.rpc("labellens_save_scan", {
      p_scan_id: scanId,
      p_image_path: imagePath,
      p_original_text: typeof originalOcrText === "string" ? originalOcrText : ocrText,
      p_corrected_text: ocrText,
      p_analysis: analysis,
    });
    if (saveError) {
      console.error("Could not save the analyzed product scan.", summarizeServerError(saveError));
      const { error: cleanupError } = await supabase.storage.from("product-labels").remove([imagePath]);
      if (cleanupError) console.error("Could not clean up an unlinked private label image.", summarizeServerError(cleanupError));
      return errorResponse("SCAN_SAVE_FAILED", "Analysis completed, but the scan could not be saved to your account.", 503);
    }
    return Response.json({ analysis, scanId }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Could not persist the analyzed product scan.", summarizeServerError(error));
    if (imageUploaded) {
      try {
        const { error: cleanupError } = await supabase.storage.from("product-labels").remove([imagePath]);
        if (cleanupError) console.error("Could not clean up an unlinked private label image.", summarizeServerError(cleanupError));
      } catch (cleanupError) {
        console.error("Could not clean up an unlinked private label image.", summarizeServerError(cleanupError));
      }
    }
    return errorResponse("SCAN_SAVE_FAILED", "Analysis completed, but the scan could not be saved to your account.", 503);
  }
}
