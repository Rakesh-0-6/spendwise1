export const FALLBACK_SITE_URL = "https://3000-i9nbov00su2eqros60k3m.e2b.app";

const configuredSiteUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "");

/** Resolve the public origin from an explicit production setting or proxy headers. */
export function resolveSiteUrl(headers: Pick<Headers, "get">): string {
  if (configuredSiteUrl) return configuredSiteUrl;
  const host = headers.get("x-forwarded-host") || headers.get("host");
  if (host) {
    const protocol = headers.get("x-forwarded-proto")?.split(",")[0] || (host.includes("localhost") ? "http" : "https");
    return `${protocol}://${host}`;
  }
  return FALLBACK_SITE_URL;
}
