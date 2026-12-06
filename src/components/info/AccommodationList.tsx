import type { Accommodation } from "@/lib/config";
import { Card } from "@/components/ui/Card";
import { mapDirectionsUrl, mapEmbedSrc, mapSearchUrl } from "@/lib/maps";

export function AccommodationList({
  items,
  emptyMessage,
  visitLabel,
  mapLabel,
  directionsLabel,
  apiKey,
}: {
  items: Accommodation[];
  emptyMessage?: string;
  visitLabel?: string;
  mapLabel?: string;
  directionsLabel?: string;
  apiKey?: string;
}) {
  if (!items || items.length === 0) {
    return <p className="text-sm text-stone-500">{emptyMessage ?? "Accommodation details to be announced."}</p>;
  }
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {items.map((acc, idx) => {
        const query = acc.address?.trim() || acc.name;
        return (
          <Card key={`${acc.name}-${idx}`} className="flex flex-col overflow-hidden p-0">
            <iframe
              src={mapEmbedSrc(query, apiKey)}
              title={`Map — ${acc.name}`}
              className="h-48 w-full border-0"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
            <div className="flex flex-1 flex-col p-4">
              <h3 className="font-medium">{acc.name}</h3>
              {acc.address && <p className="mt-1 text-xs text-stone-500">{acc.address}</p>}
              {acc.note && <p className="mt-2 text-sm text-stone-600">{acc.note}</p>}
              <div className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-3 text-sm">
                {acc.url && (
                  <a href={acc.url} target="_blank" rel="noopener noreferrer" className="underline hover:text-stone-700">
                    {visitLabel ?? "Visit website"}
                  </a>
                )}
                <a
                  href={acc.mapUrl ?? mapSearchUrl(query)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-stone-700"
                >
                  {mapLabel ?? "Open in Google Maps"}
                </a>
                <a href={mapDirectionsUrl(query)} target="_blank" rel="noopener noreferrer" className="underline hover:text-stone-700">
                  {directionsLabel ?? "Get directions"}
                </a>
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
