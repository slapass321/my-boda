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
    return new Intl.DateTimeFormat(lang, { dateStyle: "full" }).format(d);
  } catch {
    return dateStr;
  }
}

const ClassicElegance: FC<{ config: SiteConfig; lang?: Locale; dict?: Dictionary }> = ({ config, lang = "en", dict }) => {
  const ctx = useThemeOptional();
  const tokens = ctx?.tokens ?? getThemeForConfig(config);
  const effectiveConfig = ctx?.config ?? config;
  const dateFormatted = formatDate(effectiveConfig.weddingDate, lang);

  return (
    <div
      style={{
        backgroundColor: tokens.colors.background,
        color: tokens.colors.foreground,
      }}
    >
      {/* Hero */}
      <section className="mx-auto max-w-5xl px-6 py-content text-center md:py-section">
        <p
          className="mb-6 text-xs font-medium uppercase tracking-[0.3em] text-stone-500"
          style={{ color: tokens.colors.accent }}
        >
          — You are cordially invited —
        </p>
        <h1
          className="font-serif text-5xl font-light tracking-tight md:text-7xl"
          style={{ fontFamily: tokens.typography.headingFont }}
        >
          {effectiveConfig.coupleName}
        </h1>
        <div className="mx-auto my-8 flex max-w-md items-center justify-center gap-4" aria-hidden="true">
          <span className="h-px flex-1 bg-stone-200" />
          <span
            className="h-2 w-2 rotate-45 border"
            style={{ borderColor: tokens.colors.accent, backgroundColor: tokens.colors.accentMuted }}
          />
          <span className="h-px flex-1 bg-stone-200" />
        </div>
        <p className="font-serif text-lg italic text-stone-600" style={{ fontFamily: tokens.typography.headingFont }}>
          {dateFormatted}
        </p>
        <p className="mt-2 text-sm uppercase tracking-widest text-stone-500">{effectiveConfig.venue}</p>
        <div className="mt-10">
          <Countdown
            date={effectiveConfig.weddingDate}
            time={effectiveConfig.weddingTime}
            labels={dict?.countdown ?? DEFAULT_COUNTDOWN_LABELS}
            accent={tokens.colors.accent}
            className=""
          />
        </div>

        <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
          {/* Button consumes accent via useTheme hook — no prop drilling */}
          <Button href={`/${lang}/rsvp`} className="rounded-none border border-transparent px-10">
            {dict?.nav.rsvp ?? "RSVP"}
          </Button>
          <Button href={`/${lang}/info`} variant="secondary" className="rounded-none border-stone-300 px-10">
            {dict?.nav.info ?? "Details"}
          </Button>
        </div>
      </section>

      {effectiveConfig.schedule.length > 0 && (
        <section className="border-t bg-white/60" style={{ borderColor: tokens.colors.border }}>
          <div className="mx-auto max-w-5xl px-6 py-content">
            <h2
              className="text-center font-serif text-3xl font-light tracking-wide"
              style={{ fontFamily: tokens.typography.headingFont }}
            >
              {dict?.info.schedule ?? "Schedule"}
            </h2>
            <div className="mx-auto mt-10 max-w-2xl">
              <ul className="relative border-l pl-8" style={{ borderColor: tokens.colors.border }}>
                {effectiveConfig.schedule.map((item, idx) => (
                  <li key={`${item.title}-${idx}`} className="relative mb-10 last:mb-0">
                    <span
                      aria-hidden="true"
                      className="absolute -left-[9px] top-1 h-2 w-2 rotate-45 border bg-white"
                      style={{ borderColor: tokens.colors.accent }}
                    />
                    <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: tokens.colors.accent }}>
                      {item.time}
                    </p>
                    <h3 className="mt-1 font-serif text-lg" style={{ fontFamily: tokens.typography.headingFont }}>
                      {item.title}
                    </h3>
                    {item.description && <p className="mt-1 text-sm text-stone-500">{item.description}</p>}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {effectiveConfig.notes.length > 0 && (
        <section className="mx-auto max-w-5xl px-6 py-content">
          <h2
            className="mb-8 text-center font-serif text-3xl font-light tracking-wide"
            style={{ fontFamily: tokens.typography.headingFont }}
          >
            {dict?.info.notes ?? "Good to know"}
          </h2>
          <Notes items={effectiveConfig.notes} />
        </section>
      )}

      <section className="mx-auto max-w-5xl px-6 pb-content">
        <MapEmbed
          venue={effectiveConfig.venue}
          address={effectiveConfig.venueAddress}
          venueMapUrl={effectiveConfig.venueMapUrl}
          apiKey={effectiveConfig.googleMapsApiKey}
          openLabel={dict?.info.openInMaps}
          directionsLabel={dict?.info.directions}
          heightClass="h-80"
        />
      </section>
    </div>
  );
};

export default ClassicElegance;
