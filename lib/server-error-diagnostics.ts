export function summarizeServerError(error: unknown) {
  if (typeof error !== "object" || error === null) {
    return { type: typeof error };
  }

  const details = error as Record<string, unknown>;
  const message = typeof details.message === "string"
    ? details.message
      .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[redacted email]")
      .replace(/\b(?:AIza[0-9A-Za-z_-]{20,}|sb_(?:secret|publishable)_[0-9A-Za-z_-]{20,})\b/g, "[redacted key]")
      .replace(/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, "[redacted token]")
      .slice(0, 500)
    : undefined;

  return {
    name: typeof details.name === "string" ? details.name : undefined,
    code: typeof details.code === "string" ? details.code : undefined,
    status: typeof details.status === "number" ? details.status : undefined,
    message,
  };
}
