import { NextRequest, NextResponse } from "next/server";
import { getImmichShare, immichUrl, IMMICH_ASSET_ID_RE } from "@/lib/immich";

export const runtime = "nodejs";

const PASSTHROUGH_HEADERS = ["content-type", "content-length", "content-range", "accept-ranges"];

/** Streams Immich video playback (with Range support) so guests never need the share link or its password. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const share = getImmichShare();
  if (!share) return NextResponse.json({ error: "not_configured" }, { status: 404 });

  const { id } = await params;
  if (!IMMICH_ASSET_ID_RE.test(id)) return NextResponse.json({ error: "invalid_id" }, { status: 400 });

  const range = req.headers.get("range");
  let upstream: Response;
  try {
    upstream = await fetch(immichUrl(share, `/assets/${id}/video/playback`), {
      headers: range ? { Range: range } : {},
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ error: "upstream_unreachable" }, { status: 502 });
  }
  if (!upstream.ok || !upstream.body) {
    const status = upstream.status === 404 || upstream.status === 416 ? upstream.status : 502;
    return NextResponse.json({ error: "not_found" }, { status });
  }

  const headers = new Headers({ "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" });
  for (const name of PASSTHROUGH_HEADERS) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new NextResponse(upstream.body, { status: upstream.status, headers });
}
