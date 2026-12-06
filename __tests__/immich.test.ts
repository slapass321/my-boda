/** @jest-environment node */
import { getImmichShare, listImmichAlbum, parseImmichShareUrl, uploadToImmich } from "@/lib/immich";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("parseImmichShareUrl", () => {
  it("parses /share/<key> links", () => {
    expect(parseImmichShareUrl("https://photos.example.com/share/AbC_12-3")).toEqual({
      shareUrl: "https://photos.example.com/share/AbC_12-3",
      apiBase: "https://photos.example.com/api",
      key: "AbC_12-3",
    });
  });
  it("parses /s/<slug> links under a sub-path and honours an internal URL", () => {
    expect(parseImmichShareUrl("https://example.com/immich/s/our-wedding", "http://immich-server:2283")).toEqual({
      shareUrl: "https://example.com/immich/s/our-wedding",
      apiBase: "http://immich-server:2283/api",
      slug: "our-wedding",
    });
  });
  it("rejects non-share or unsafe URLs", () => {
    expect(parseImmichShareUrl("https://photos.example.com/albums/123")).toBeNull();
    expect(parseImmichShareUrl("javascript:alert(1)//share/x")).toBeNull();
    expect(getImmichShare({})).toBeNull();
  });
});

describe("listImmichAlbum", () => {
  const share = parseImmichShareUrl("https://photos.example.com/share/key1")!;

  it("reads assets through the timeline API", async () => {
    const calls: string[] = [];
    const fetchImpl = (async (url: string) => {
      calls.push(url);
      if (url.includes("/shared-links/me")) return jsonResponse({ album: { id: "alb", albumName: "Our wedding" } });
      if (url.includes("/timeline/buckets")) return jsonResponse([{ timeBucket: "2027-06-01", count: 2 }]);
      return jsonResponse({ id: ["a1", "a2"], isImage: [true, false], ratio: [1.5, 0.5] });
    }) as unknown as typeof fetch;

    const album = await listImmichAlbum(share, fetchImpl);
    expect(album).toEqual({
      name: "Our wedding",
      assets: [
        { id: "a1", isImage: true, ratio: 1.5 },
        { id: "a2", isImage: false, ratio: 0.5 },
      ],
    });
    expect(calls.every((u) => u.includes("key=key1"))).toBe(true);
    expect(calls[2]).toContain("albumId=alb");
  });

  it("falls back to album.assets from older servers", async () => {
    const fetchImpl = (async () =>
      jsonResponse({ album: { id: "alb", albumName: "Old", assets: [{ id: "x", type: "IMAGE", width: 4, height: 2 }] } })) as unknown as typeof fetch;
    expect(await listImmichAlbum(share, fetchImpl)).toEqual({ name: "Old", assets: [{ id: "x", isImage: true, ratio: 2 }] });
  });

  it("sorts embedded assets newest first", async () => {
    const fetchImpl = (async () =>
      jsonResponse({
        album: { id: "alb" },
        assets: [
          { id: "old", fileCreatedAt: "2027-06-12T10:00:00.000Z" },
          { id: "new", fileCreatedAt: "2027-06-12T18:00:00.000Z" },
          { id: "whole", fileCreatedAt: "2027-06-12T19:00:00Z" },
          { id: "frac", fileCreatedAt: "2027-06-12T19:00:00.500Z" },
        ],
      })) as unknown as typeof fetch;
    expect((await listImmichAlbum(share, fetchImpl)).assets.map((a) => a.id)).toEqual(["frac", "whole", "new", "old"]);
  });

  it("uses top-level shared-link assets when present", async () => {
    const fetchImpl = (async () =>
      jsonResponse({ album: { id: "alb", albumName: "Mid" }, assets: [{ id: "y", type: "VIDEO" }] })) as unknown as typeof fetch;
    expect(await listImmichAlbum(share, fetchImpl)).toEqual({ name: "Mid", assets: [{ id: "y", isImage: false, ratio: 1 }] });
  });

  it("retries the legacy size=MONTH timeline on a 400", async () => {
    const calls: string[] = [];
    const fetchImpl = (async (url: string) => {
      calls.push(url);
      if (url.includes("/shared-links/me")) return jsonResponse({ album: { id: "alb", albumName: "Legacy" }, assets: [] });
      if (!url.includes("size=MONTH")) return jsonResponse({ message: "size must be MONTH or DAY" }, 400);
      if (url.includes("/timeline/buckets")) return jsonResponse([{ timeBucket: "2027-06-01", count: 1 }]);
      return jsonResponse([{ id: "z", type: "IMAGE", exifInfo: { exifImageWidth: 3, exifImageHeight: 2 } }]);
    }) as unknown as typeof fetch;
    expect(await listImmichAlbum(share, fetchImpl)).toEqual({ name: "Legacy", assets: [{ id: "z", isImage: true, ratio: 1.5 }] });
    expect(calls.filter((u) => u.includes("size=MONTH"))).toHaveLength(2);
  });

  it("throws on upstream errors", async () => {
    const fetchImpl = (async () => jsonResponse({}, 401)) as unknown as typeof fetch;
    await expect(listImmichAlbum(share, fetchImpl)).rejects.toThrow("401");
  });
});

describe("password-protected shares", () => {
  const share = parseImmichShareUrl("https://photos.example.com/share/key1", undefined, "pw")!;

  it("logs in with POST /shared-links/login on current Immich", async () => {
    const calls: { url: string; method?: string; body?: unknown }[] = [];
    const fetchImpl = (async (url: string, init: RequestInit = {}) => {
      calls.push({ url, method: init.method, body: init.body });
      if (url.includes("/shared-links/login")) return jsonResponse({ album: { id: "alb", albumName: "A", assets: [{ id: "a1" }] } }, 201);
      return jsonResponse({ message: "unexpected" }, 500);
    }) as unknown as typeof fetch;
    expect(await listImmichAlbum(share, fetchImpl)).toEqual({ name: "A", assets: [{ id: "a1", isImage: true, ratio: 1 }] });
    expect(calls[0]).toEqual({
      url: "https://photos.example.com/api/shared-links/login?key=key1",
      method: "POST",
      body: JSON.stringify({ password: "pw" }),
    });
  });

  it("falls back to the password query on older Immich", async () => {
    const fetchImpl = (async (url: string) => {
      if (url.includes("/shared-links/login")) return jsonResponse({ message: "Not Found" }, 404);
      if (url.includes("/shared-links/me?password=pw&key=key1")) return jsonResponse({ assets: [{ id: "a1" }] });
      return jsonResponse({ message: "Password required" }, 401);
    }) as unknown as typeof fetch;
    expect((await listImmichAlbum(share, fetchImpl)).assets.map((a) => a.id)).toEqual(["a1"]);
  });

  it("does not upload when the share password is rejected", async () => {
    const urls: string[] = [];
    const fetchImpl = (async (url: string) => {
      urls.push(url);
      if (url.includes("/shared-links/login")) return jsonResponse({ message: "Invalid password" }, 401);
      return jsonResponse({ id: "new", status: "created" }, 201);
    }) as unknown as typeof fetch;
    await expect(uploadToImmich(share, new File(["d"], "a.jpg", { type: "image/jpeg" }), fetchImpl)).rejects.toThrow("(401)");
    expect(urls.some((u) => u.includes("/api/assets?"))).toBe(false);
  });

  it("reads IMMICH_SHARE_PASSWORD", () => {
    expect(getImmichShare({ IMMICH_SHARE_URL: "https://photos.example.com/share/key1", IMMICH_SHARE_PASSWORD: "pw" })?.password).toBe("pw");
  });
});

describe("uploadToImmich", () => {
  const rejectedAdd = (albumAssets: { id: string }[]) =>
    (async (url: string) => {
      if (url.includes("/shared-links/me")) return jsonResponse({ album: { id: "alb", albumName: "A", assets: albumAssets } });
      if (url.includes("/albums/")) return jsonResponse({ message: "Not found or no album.addAsset access" }, 400);
      return jsonResponse({ id: "new", status: "created" }, 201);
    }) as unknown as typeof fetch;

  it("succeeds when the album add is rejected but the server already added the asset", async () => {
    const share = parseImmichShareUrl("https://photos.example.com/share/key1")!;
    const file = new File(["d"], "a.jpg", { type: "image/jpeg" });
    await expect(uploadToImmich(share, file, rejectedAdd([{ id: "new" }]))).resolves.toEqual({ id: "new", status: "created" });
  });

  it("fails when the album add is rejected and the asset is not in the album", async () => {
    const share = parseImmichShareUrl("https://photos.example.com/share/key1")!;
    const file = new File(["d"], "a.jpg", { type: "image/jpeg" });
    await expect(uploadToImmich(share, file, rejectedAdd([{ id: "other" }]))).rejects.toThrow("Immich request failed (502)");
  });

  it("posts multipart data with the share key and adds the asset to the album", async () => {
    let captured: { url: string; body: FormData } | null = null;
    let albumAdd: { url: string; method?: string; body?: string } | null = null;
    const fetchImpl = (async (url: string, init: RequestInit = {}) => {
      if (url.includes("/shared-links/me")) return jsonResponse({ album: { id: "alb" } });
      if (url.includes("/albums/")) {
        albumAdd = { url, method: init.method, body: init.body as string };
        return jsonResponse([{ id: "new", success: true }]);
      }
      captured = { url, body: init.body as FormData };
      return jsonResponse({ id: "new", status: "created" }, 201);
    }) as unknown as typeof fetch;
    const share = parseImmichShareUrl("https://photos.example.com/share/key1")!;
    const file = new File(["data"], "pic.jpg", { type: "image/jpeg", lastModified: Date.UTC(2027, 5, 12) });

    await expect(uploadToImmich(share, file, fetchImpl)).resolves.toEqual({ id: "new", status: "created" });
    expect(captured!.url).toBe("https://photos.example.com/api/assets?key=key1");
    expect(captured!.body.get("filename")).toBe("pic.jpg");
    expect(captured!.body.get("fileCreatedAt")).toBe("2027-06-12T00:00:00.000Z");
    expect(captured!.body.get("assetData")).toBeInstanceOf(File);
    expect(albumAdd).toEqual({
      url: "https://photos.example.com/api/albums/alb/assets?key=key1",
      method: "PUT",
      body: JSON.stringify({ ids: ["new"] }),
    });
  });
});
