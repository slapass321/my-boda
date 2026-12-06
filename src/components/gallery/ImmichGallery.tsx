"use client";

import { useCallback, useEffect, useState } from "react";
import type { Dictionary } from "@/lib/i18n";
import type { ImmichAsset } from "@/lib/immich";

type Props = {
  assets: ImmichAsset[];
  messages: Dictionary["gallery"];
};

const thumb = (id: string, size: "thumbnail" | "preview") => `/api/v1/immich/assets/${id}?size=${size}`;

export function ImmichGallery({ assets, messages }: Props) {
  const [open, setOpen] = useState<number | null>(null);

  const step = useCallback(
    (delta: number) => setOpen((i) => (i === null ? i : (i + delta + assets.length) % assets.length)),
    [assets.length]
  );

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      // Arrow keys on a focused video seek within it instead of switching items.
      if (e.target instanceof HTMLVideoElement) return;
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, step]);

  if (assets.length === 0) {
    return <p className="rounded border border-dashed px-6 py-12 text-center text-sm text-stone-500">{messages.empty}</p>;
  }

  const current = open === null ? null : assets[open];

  return (
    <>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        {assets.map((asset, index) => (
          <li key={asset.id} className="relative overflow-hidden rounded bg-stone-100">
            <button
              type="button"
              onClick={() => setOpen(index)}
              className="block w-full focus-visible:outline-none focus-visible:ring-2"
              aria-label={asset.isImage ? messages.openPhoto : messages.video}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- proxied Immich thumbnail */}
              <img src={thumb(asset.id, "thumbnail")} alt="" loading="lazy" className="aspect-square w-full object-cover" />
              {!asset.isImage && (
                <span className="absolute bottom-1 right-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-medium uppercase text-white">
                  ▶ {messages.video}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>

      {current && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4"
          onClick={() => setOpen(null)}
        >
          <div className="relative flex max-h-full max-w-5xl flex-col items-center" onClick={(e) => e.stopPropagation()}>
            {current.isImage ? (
              // eslint-disable-next-line @next/next/no-img-element -- proxied Immich preview
              <img src={thumb(current.id, "preview")} alt="" className="max-h-[80vh] max-w-full object-contain" />
            ) : (
              <video
                key={current.id}
                src={`/api/v1/immich/assets/${current.id}/video`}
                poster={thumb(current.id, "preview")}
                controls
                playsInline
                className="max-h-[80vh] max-w-full"
              />
            )}
            <div className="mt-3 flex items-center gap-4 text-sm text-white">
              <button type="button" onClick={() => step(-1)} className="rounded border border-white/40 px-3 py-1">
                ← {messages.previous}
              </button>
              <span className="tabular-nums text-white/70">
                {(open ?? 0) + 1} / {assets.length}
              </span>
              <button type="button" onClick={() => step(1)} className="rounded border border-white/40 px-3 py-1">
                {messages.next} →
              </button>
              <button type="button" onClick={() => setOpen(null)} className="rounded border border-white/40 px-3 py-1">
                {messages.close}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
