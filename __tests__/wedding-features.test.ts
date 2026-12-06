import { getSiteConfigFromEnv } from "@/lib/config";
import { isGoogleMapsEmbedUrl, mapDirectionsUrl, mapEmbedSrc, mapSearchUrl } from "@/lib/maps";
import { countdownParts, weddingTarget } from "@/components/home/Countdown";

describe("site config — wedding features", () => {
  it("parses notes, venue address, wedding time and maps key", () => {
    const cfg = getSiteConfigFromEnv({
      NEXT_PUBLIC_NOTES_JSON: JSON.stringify([{ title: "Dress code", body: "Garden formal" }, { title: "" }]),
      NEXT_PUBLIC_VENUE_ADDRESS: " 1 Main St ",
      NEXT_PUBLIC_WEDDING_TIME: "16:30+08:00",
      NEXT_PUBLIC_GOOGLE_MAPS_API_KEY: "abc",
    });
    expect(cfg.notes).toEqual([{ title: "Dress code", body: "Garden formal" }]);
    expect(cfg.venueAddress).toBe("1 Main St");
    expect(cfg.weddingTime).toBe("16:30+08:00");
    expect(cfg.googleMapsApiKey).toBe("abc");
  });

  it("drops an invalid wedding time and keeps accommodation address/mapUrl", () => {
    const cfg = getSiteConfigFromEnv({
      NEXT_PUBLIC_WEDDING_TIME: "4pm",
      NEXT_PUBLIC_ACCOMMODATIONS_JSON: JSON.stringify([
        { name: "Hotel", address: "2 Side St", mapUrl: "https://maps.app.goo.gl/x" },
        { name: "Bad", mapUrl: "javascript:alert(1)" },
      ]),
    });
    expect(cfg.weddingTime).toBe("");
    expect(cfg.accommodations).toEqual([{ name: "Hotel", address: "2 Side St", mapUrl: "https://maps.app.goo.gl/x" }]);
  });
});

describe("maps helpers", () => {
  it("builds keyless and keyed embed URLs", () => {
    expect(mapEmbedSrc("Villa del Sol")).toBe("https://maps.google.com/maps?q=Villa%20del%20Sol&output=embed");
    expect(mapEmbedSrc("A&B", "k")).toBe("https://www.google.com/maps/embed/v1/place?key=k&q=A%26B");
  });
  it("builds search and directions links", () => {
    expect(mapSearchUrl("X Y")).toBe("https://www.google.com/maps/search/?api=1&query=X%20Y");
    expect(mapDirectionsUrl("X Y")).toBe("https://www.google.com/maps/dir/?api=1&destination=X%20Y");
  });
  it("detects Google embed URLs", () => {
    expect(isGoogleMapsEmbedUrl("https://www.google.com/maps/embed?pb=123")).toBe(true);
    expect(isGoogleMapsEmbedUrl("https://maps.google.com/maps?q=x&output=embed")).toBe(true);
    expect(isGoogleMapsEmbedUrl("https://maps.google.com/?q=x")).toBe(false);
    expect(isGoogleMapsEmbedUrl("https://evil.com/maps/embed")).toBe(false);
  });
});

describe("countdown", () => {
  it("honours an explicit UTC offset", () => {
    expect(weddingTarget("2027-06-12", "16:00+08:00").toISOString()).toBe("2027-06-12T08:00:00.000Z");
  });
  it("splits the remaining time and returns null once passed", () => {
    const target = new Date("2027-06-12T08:00:00Z");
    expect(countdownParts(target, new Date("2027-06-10T06:58:30Z"))).toEqual({ days: 2, hours: 1, minutes: 1, seconds: 30 });
    expect(countdownParts(target, new Date("2027-06-12T09:00:00Z"))).toBeNull();
  });
});
