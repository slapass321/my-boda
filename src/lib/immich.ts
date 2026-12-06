/**
 * Immich shared-album integration (server-only).
 *
 * The couple creates an album in their Immich server, shares it via a public
 * link with "Allow upload" enabled, and sets IMMICH_SHARE_URL to that link
 * (`https://photos.example.com/share/<key>` or `https://photos.example.com/s/<slug>`).
 * The site lists the album and forwards guest uploads using the link's key;
 * Immich adds anything uploaded with a shared-link key to that album.
 * Password-protected links need IMMICH_SHARE_PASSWORD.
 */

export type ImmichShare = {
  shareUrl: string;
  apiBase: string;
  key?: string;
  slug?: string;
  password?: string;
};

export type ImmichAsset = {
  id: string;
  isImage: boolean;
  ratio: number;
};

export type ImmichAlbum = {
  name?: string;
  assets: ImmichAsset[];
};

export const IMMICH_ASSET_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseImmichShareUrl(
  shareUrl: string | undefined,
  internalUrl?: string,
  password?: string
): ImmichShare | null {
  if (!shareUrl) return null;
  let u: URL;
  try {
    u = new URL(shareUrl);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  const match = u.pathname.match(/^(.*?)\/(share|s)\/([A-Za-z0-9_-]+)\/?$/);
  if (!match) return null;
  const [, prefix, kind, token] = match;

  let base = `${u.origin}${prefix}`;
  if (internalUrl) {
    try {
      const internal = new URL(internalUrl);
      if (internal.protocol === "https:" || internal.protocol === "http:") {
        base = `${internal.origin}${internal.pathname}`;
      }
    } catch {
      // ignore invalid internal URL, fall back to the public origin
    }
  }

  return {
    shareUrl: u.toString(),
    apiBase: `${base.replace(/\/+$/, "")}/api`,
    ...(kind === "share" ? { key: token } : { slug: token }),
    ...(password ? { password } : {}),
  };
}

export function getImmichShare(
  env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env
): ImmichShare | null {
  return parseImmichShareUrl(
    env.IMMICH_SHARE_URL?.trim(),
    env.IMMICH_INTERNAL_URL?.trim() || undefined,
    env.IMMICH_SHARE_PASSWORD || undefined
  );
}

function authParams(share: ImmichShare, extra: Record<string, string> = {}): string {
  const params = new URLSearchParams(extra);
  if (share.key) params.set("key", share.key);
  if (share.slug) params.set("slug", share.slug);
  return params.toString();
}

export function immichUrl(share: ImmichShare, path: string, extra: Record<string, string> = {}): string {
  return `${share.apiBase}${path}?${authParams(share, extra)}`;
}

export class ImmichError extends Error {
  constructor(public readonly status: number) {
    super(`Immich request failed (${status})`);
  }
}

async function getJson<T>(url: string, fetchImpl: typeof fetch): Promise<T> {
  const res = await fetchImpl(url, { headers: { Accept: "application/json" }, cache: "no-store" });
  if (!res.ok) throw new ImmichError(res.status);
  return (await res.json()) as T;
}

type RawAsset = { id: string; type?: string; fileCreatedAt?: string; width?: number | null; height?: number | null; exifInfo?: { exifImageWidth?: number; exifImageHeight?: number } };
type SharedLinkMe = {
  album?: { id: string; albumName?: string; assets?: RawAsset[] };
  assets?: RawAsset[];
};
/**
 * Shared-link metadata. Immich only checks the link password here; Immich ≥ 2
 * takes it via POST /shared-links/login, older servers as a `password` query.
 */
async function getSharedLinkMe(share: ImmichShare, fetchImpl: typeof fetch): Promise<SharedLinkMe> {
  if (!share.password) return getJson<SharedLinkMe>(immichUrl(share, "/shared-links/me"), fetchImpl);
  const res = await fetchImpl(immichUrl(share, "/shared-links/login"), {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({ password: share.password }),
    cache: "no-store",
  });
  if (res.ok) return (await res.json()) as SharedLinkMe;
  if (res.status !== 404) throw new ImmichError(res.status);
  return getJson<SharedLinkMe>(immichUrl(share, "/shared-links/me", { password: share.password }), fetchImpl);
}

type TimeBucket = { timeBucket: string; count: number };
type TimeBucketAssets = { id: string[]; isImage: boolean[]; ratio?: number[] } | RawAsset[];

function fromRaw(asset: RawAsset): ImmichAsset {
  const w = asset.width ?? asset.exifInfo?.exifImageWidth;
  const h = asset.height ?? asset.exifInfo?.exifImageHeight;
  return { id: asset.id, isImage: asset.type !== "VIDEO", ratio: w && h ? w / h : 1 };
}

/**
 * List the shared album's assets, newest first. Uses assets embedded in the
 * shared-link response when present, otherwise the timeline API — columnar
 * (Immich ≥ 1.133) or, on a 400, the legacy `size=MONTH` variant.
 */
export async function listImmichAlbum(share: ImmichShare, fetchImpl: typeof fetch = fetch): Promise<ImmichAlbum> {
  const me = await getSharedLinkMe(share, fetchImpl);

  if (!me.album) {
    return { assets: (me.assets ?? []).map(fromRaw) };
  }
  const name = me.album.albumName;
  const embedded = me.album.assets?.length ? me.album.assets : me.assets?.length ? me.assets : null;
  if (embedded) {
    const createdAt = (asset: RawAsset) => Date.parse(asset.fileCreatedAt ?? "") || 0;
    const newestFirst = [...embedded].sort((a, b) => createdAt(b) - createdAt(a));
    return { name, assets: newestFirst.map(fromRaw) };
  }

  const albumId = me.album.id;
  const readTimeline = async (extra: Record<string, string>) => {
    const buckets = await getJson<TimeBucket[]>(
      immichUrl(share, "/timeline/buckets", { albumId, order: "desc", ...extra }),
      fetchImpl
    );
    return Promise.all(
      buckets.map((bucket) =>
        getJson<TimeBucketAssets>(
          immichUrl(share, "/timeline/bucket", { albumId, timeBucket: bucket.timeBucket, order: "desc", ...extra }),
          fetchImpl
        )
      )
    );
  };
  let pages: TimeBucketAssets[];
  try {
    pages = await readTimeline({});
  } catch (err) {
    if (!(err instanceof ImmichError && err.status === 400)) throw err;
    pages = await readTimeline({ size: "MONTH" });
  }
  const assets = pages.flatMap((page) =>
    Array.isArray(page)
      ? page.map(fromRaw)
      : page.id.map((id, i) => ({ id, isImage: page.isImage[i] ?? true, ratio: page.ratio?.[i] || 1 }))
  );
  return { name, assets };
}

async function addToAlbum(share: ImmichShare, albumId: string, assetId: string, fetchImpl: typeof fetch) {
  try {
    const res = await fetchImpl(immichUrl(share, `/albums/${albumId}/assets`), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: [assetId] }),
      cache: "no-store",
    });
    if (!res.ok) return false;
    const results = (await res.json()) as { id: string; success: boolean; error?: string }[];
    return results.every((r) => r.success || r.error === "duplicate");
  } catch {
    return false;
  }
}

export type ImmichUploadResult = { id: string; status: "created" | "replaced" | "duplicate" };

export async function uploadToImmich(
  share: ImmichShare,
  file: File,
  fetchImpl: typeof fetch = fetch
): Promise<ImmichUploadResult> {
  const timestamp = new Date(file.lastModified || Date.now()).toISOString();
  const form = new FormData();
  form.append("assetData", file, file.name);
  form.append("filename", file.name);
  form.append("fileCreatedAt", timestamp);
  form.append("fileModifiedAt", timestamp);
  // Required by Immich < 2.x, ignored by newer servers.
  form.append("deviceAssetId", `my-boda-${Date.now()}-${Math.random().toString(36).slice(2)}-${file.name}`);
  form.append("deviceId", "my-boda");

  // Read the share first so a rejected password fails before Immich stores the file.
  const me = await getSharedLinkMe(share, fetchImpl);
  const res = await fetchImpl(immichUrl(share, "/assets"), { method: "POST", body: form, cache: "no-store" });
  if (!res.ok) throw new ImmichError(res.status);
  const result = (await res.json()) as ImmichUploadResult;

  // Older Immich servers don't add shared-link uploads to the album themselves.
  // Newer ones already did and may reject this, so a failed add is only an
  // error when the asset really is missing from the album.
  if (me.album && !(await addToAlbum(share, me.album.id, result.id, fetchImpl))) {
    const album = await listImmichAlbum(share, fetchImpl);
    if (!album.assets.some((asset) => asset.id === result.id)) throw new ImmichError(502);
  }
  return result;
}
