/**
 * Google Maps URL helpers. Keyless by default (classic `output=embed`
 * iframe); when NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is set, the official
 * Maps Embed API is used instead.
 */

export function isGoogleMapsEmbedUrl(url: string | undefined): boolean {
  if (!url) return false;
  try {
    const u = new URL(url);
    if (!/(^|\.)google\.[a-z.]+$/i.test(u.hostname)) return false;
    return u.pathname.startsWith("/maps/embed") || u.searchParams.get("output") === "embed";
  } catch {
    return false;
  }
}

export function mapEmbedSrc(query: string, apiKey?: string): string {
  const q = encodeURIComponent(query);
  if (apiKey) return `https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(apiKey)}&q=${q}`;
  return `https://maps.google.com/maps?q=${q}&output=embed`;
}

export function mapSearchUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function mapDirectionsUrl(query: string): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(query)}`;
}
