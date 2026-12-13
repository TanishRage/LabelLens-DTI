const DEFAULT_NEXT_PATH = "/dashboard";

export function getSafeNextPath(value: string | null, baseUrl: string | URL): string {
  const base = new URL(baseUrl);
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return DEFAULT_NEXT_PATH;
  }

  const destination = new URL(value, base);
  if (destination.origin !== base.origin) return DEFAULT_NEXT_PATH;

  return `${destination.pathname}${destination.search}${destination.hash}`;
}
