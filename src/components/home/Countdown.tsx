"use client";

import { useEffect, useState } from "react";

export type CountdownLabels = {
  days: string;
  hours: string;
  minutes: string;
  seconds: string;
  today: string;
  married: string;
  label?: string;
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** Wedding start as a Date. Without a UTC offset the visitor's local time is used. */
export function weddingTarget(date: string, time?: string): Date {
  const match = (time ?? "").match(/^(\d{2}:\d{2})(Z|[+-]\d{2}:\d{2})?$/);
  return new Date(`${date}T${match ? match[1] : "00:00"}:00${match?.[2] ?? ""}`);
}

export function countdownParts(target: Date, now: Date) {
  const diff = target.getTime() - now.getTime();
  if (diff <= 0) return null;
  return {
    days: Math.floor(diff / DAY_MS),
    hours: Math.floor((diff % DAY_MS) / 3_600_000),
    minutes: Math.floor((diff % 3_600_000) / 60_000),
    seconds: Math.floor((diff % 60_000) / 1000),
  };
}

type Props = {
  date: string;
  time?: string;
  labels: CountdownLabels;
  accent?: string;
  className?: string;
};

export function Countdown({ date, time, labels, accent, className = "" }: Props) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const target = weddingTarget(date, time);
  if (Number.isNaN(target.getTime())) return null;

  const parts = now ? countdownParts(target, now) : undefined;
  if (now && !parts) {
    const message = now.getTime() - target.getTime() < DAY_MS ? labels.today : labels.married;
    return (
      <p className={`font-serif text-2xl ${className}`} style={{ color: accent }} role="status">
        {message}
      </p>
    );
  }

  const units: Array<[keyof CountdownLabels, number | undefined]> = [
    ["days", parts?.days],
    ["hours", parts?.hours],
    ["minutes", parts?.minutes],
    ["seconds", parts?.seconds],
  ];

  return (
    <div className={`flex justify-center gap-3 sm:gap-6 ${className}`} aria-label={labels.label ?? "Countdown"} role="timer">
      {units.map(([key, value]) => (
        <div key={key} className="min-w-[4rem] text-center">
          <p className="font-serif text-3xl tabular-nums md:text-4xl" style={{ color: accent }}>
            {value === undefined ? "–" : String(value).padStart(key === "days" ? 1 : 2, "0")}
          </p>
          <p className="mt-1 text-[10px] uppercase tracking-widest text-stone-500">{labels[key]}</p>
        </div>
      ))}
    </div>
  );
}
