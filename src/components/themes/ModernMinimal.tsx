"use client";

import { FC } from "react";
import type { SiteConfig } from "@/lib/config";
import type { Locale } from "@/i18n/locales";
import type { Dictionary } from "@/lib/i18n";
import { Button } from "@/components/ui/Button";
import { useThemeOptional } from "@/components/theme/ThemeContext";
import { getThemeForConfig } from "@/lib/theme/service";
import { Countdown } from "@/components/home/Countdown";
import { MapEmbed } from "@/components/info/MapEmbed";
import { Notes } from "@/components/info/Notes";

const DEFAULT_COUNTDOWN_LABELS = {
  days: "Days",
  hours: "Hours",
  minutes: "Minutes",
  seconds: "Seconds",
  today: "Today's the day!",
  married: "Just married!",
};

function formatDate(dateStr: string, lang: string): string {
  try {
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return dateStr;
    return new Intl.DateTimeFormat(lang, { dateStyle: "long" }).format(d);
  } catch {
    return dateStr;
  }
}

const ModernMinimal: FC<{ config: SiteConfig; lang?: Locale; dict?: Dictionary }> = ({ config, lang = "en", dict }) => {
  const ctx = useThemeOptional();
  const tokens = ctx?.tokens ?? getThemeForConfig(config);
  const effectiveConfig = ctx?.config ?? config;
  const dateFormatted = formatDate(effectiveConfig.weddingDate, lang);

  return (
    <div
      className="antialiased"
      style={{ backgroundColor: tokens.colors.background, color: tokens.colors.foreground }}
    >
      {/* Hero */}
      <section className="mx-auto max-w-6xl px-6 py-content md:py-section">
        <div className="grid gap-12 md:grid-cols-[1.1fr_0.9fr] md:items-center">
          <div>
            <p className="mb-4 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500">
              <span className="h-px w-8 bg-zinc-300" /> {dateFormatted}
            </p>
            <h1
              className="font-serif text-5xl font-black uppercase leading-[0.9] tracking-tighter md:text-7xl"
              style={{ fontFamily: tokens.typography.headingFont }}
            >
              {effectiveConfig.coupleName.split(/ & | and /i).map((part, i, arr) => (
                <span key={i} className="block">
                  {part.trim()}
                  {i < arr.length - 1 && <span className="font-light text-zinc-400"> &</span>}
                </span>
              ))}
            </h1>
            <p className="mt-6 max-w-md text-sm leading-relaxed text-zinc-500">
              {effectiveConfig.venue} — Save the date. Join us for a modern celebration.
            </p>
            <div className="mt-8 flex gap-3">
              {/* Accent consumed via context — no prop needed */}
              <Button href={`/${lang}/rsvp`} className="rounded-none bg-zinc-900 px-8 text-white hover:bg-zinc-800">
                {dict?.nav.rsvp ?? "RSVP"} →
              </Button>
              <Button href={`/${lang}/info`} variant="secondary" className="rounded-none border-zinc-900 px-8">
                {dict?.nav.info ?? "Info"}
              </Button>
            </div>
            <div className="mt-10">
              <Countdown
            date={effectiveConfig.weddingDate}
            time={effectiveConfig.weddingTime}
            labels={dict?.countdown ?? DEFAULT_COUNTDOWN_LABELS}
            accent={tokens.colors.accent}
            className="justify-start"
          />
            </div>
          </div>
          <div className="relative">
            <div className="aspect-[4/3] border bg-zinc-50 p-6" style={{ borderColor: tokens.colors.border }}>
              <div className="flex h-full flex-col justify-between">
                <div className="flex justify-between text-[10px] uppercase tracking-widest text-zinc-400">
                  <span>Invitation</span>
                  <span>No. 001</span>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-black uppercase tracking-tighter">{effectiveConfig.coupleName}</p>
                  <p className="mt-2 text-xs uppercase tracking-widest text-zinc-500">{dateFormatted}</p>
                </div>
                <div className="h-px w-full bg-zinc-200" />
                <p className="text-center text-xs uppercase tracking-widest text-zinc-400">{effectiveConfig.venue}</p>
              </div>
            </div>
            <div className="absolute -bottom-3 -right-3 h-24 w-24 border bg-white -z-10 hidden md:block" style={{ borderColor: tokens.colors.border }} />
          </div>
        </div>
      </section>

      {effectiveConfig.schedule.length > 0 && (
        <section className="border-y bg-zinc-50" style={{ borderColor: tokens.colors.border }}>
          <div className="mx-auto max-w-6xl px-6 py-content">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-[0.2em]">{dict?.info.schedule ?? "Schedule"}</h2>
              <span className="text-xs uppercase tracking-widest text-zinc-400">{effectiveConfig.schedule.length}</span>
            </div>
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {effectiveConfig.schedule.map((item, idx) => (
                <div key={`${item.title}-${idx}`} className="border bg-white p-6" style={{ borderColor: tokens.colors.border }}>
                  <p className="text-xs font-mono text-zinc-500">{item.time}</p>
                  <h3 className="mt-2 text-base font-semibold uppercase tracking-tight">{item.title}</h3>
                  {item.description && <p className="mt-1 text-sm text-zinc-500">{item.description}</p>}
                  <div className="mt-4 h-1 w-8" style={{ backgroundColor: tokens.colors.accent }} />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {effectiveConfig.notes.length > 0 && (
        <section className="mx-auto max-w-6xl px-6 pt-content">
          <h2 className="mb-6 text-sm font-semibold uppercase tracking-[0.2em]">{dict?.info.notes ?? "Good to know"}</h2>
          <Notes items={effectiveConfig.notes} />
        </section>
      )}

      <section className="mx-auto max-w-6xl px-6 py-content">
        <div className="grid gap-6 md:grid-cols-[1fr_1.5fr]">
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-widest">{dict?.info.venue ?? "Venue"}</h3>
            <p className="mt-2 text-lg font-medium">{effectiveConfig.venue}</p>
            {effectiveConfig.venueAddress && <p className="mt-2 text-sm text-zinc-500">{effectiveConfig.venueAddress}</p>}
          </div>
        <MapEmbed
          venue={effectiveConfig.venue}
          address={effectiveConfig.venueAddress}
          venueMapUrl={effectiveConfig.venueMapUrl}
          apiKey={effectiveConfig.googleMapsApiKey}
          openLabel={dict?.info.openInMaps}
          directionsLabel={dict?.info.directions}
          heightClass="h-64"
        />
        </div>
      </section>
    </div>
  );
};

export default ModernMinimal;
