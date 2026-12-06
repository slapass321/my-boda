import { isGoogleMapsEmbedUrl, mapDirectionsUrl, mapEmbedSrc, mapSearchUrl } from "@/lib/maps";

type Props = {
  venue: string;
  /** Street address or place query; falls back to `venue` */
  address?: string;
  /** Optional custom Google Maps link or embed URL */
  venueMapUrl?: string;
  apiKey?: string;
  openLabel?: string;
  directionsLabel?: string;
  heightClass?: string;
  className?: string;
};

export function MapEmbed({
  venue,
  address,
  venueMapUrl,
  apiKey,
  openLabel,
  directionsLabel,
  heightClass = "h-[360px]",
  className = "",
}: Props) {
  const query = address?.trim() || venue;
  const customIsEmbed = isGoogleMapsEmbedUrl(venueMapUrl);
  const iframeSrc = customIsEmbed && venueMapUrl ? venueMapUrl : mapEmbedSrc(query, apiKey);
  const openHref = venueMapUrl && !customIsEmbed ? venueMapUrl : mapSearchUrl(query);

  return (
    <div className={`overflow-hidden rounded border border-stone-200 bg-white shadow-sm ${className}`}>
      <iframe
        src={iframeSrc}
        title={`Map — ${venue}`}
        className={`${heightClass} w-full border-0`}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        allowFullScreen
      />
      <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-stone-50 px-4 py-2 text-xs">
        <span className="text-stone-600">{address?.trim() ? `${venue} · ${address}` : venue}</span>
        <span className="flex gap-4">
          <a href={openHref} target="_blank" rel="noopener noreferrer" className="underline hover:text-stone-700">
            {openLabel ?? "Open in Google Maps"}
          </a>
          <a href={mapDirectionsUrl(query)} target="_blank" rel="noopener noreferrer" className="underline hover:text-stone-700">
            {directionsLabel ?? "Get directions"}
          </a>
        </span>
      </div>
    </div>
  );
}
