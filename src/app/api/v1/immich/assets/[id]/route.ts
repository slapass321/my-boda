import { NextRequest, NextResponse } from "next/server";
import { getImmichShare, immichUrl, IMMICH_ASSET_ID_RE } from "@/lib/immich";

export const runtime = "nodejs";

/** Proxies an Immich thumbnail/preview so guests never talk to Immich's API directly. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const share = getImmichShare();
  if (!share) return NextResponse.json({ error: "not_configured" }, { status: 404 });

  const { id } = await params;
  if (!IMMICH_ASSET_ID_RE.test(id)) return NextResponse.json({ error: "invalid_id" }, { status: 400 });

  const size = req.nextUrl.searchParams.get("size") === "preview" ? "preview" : "thumbnail";
  let upstream: Response;
  try {
    upstream = await fetch(immichUrl(share, `/assets/${id}/thumbnail`, { size }), { cache: "no-store" });
  } catch {
    return NextResponse.json({ error: "upstream_unreachable" }, { status: 502 });
  }
  if (!upstream.ok || !upstream.body) {
    return NextResponse.json({ error: "not_found" }, { status: upstream.status === 404 ? 404 : 502 });
  }

  return new NextResponse(upstream.body, {
    status: 200,
    headers: {
      "Content-Type": upstream.headers.get("content-type") ?? "image/jpeg",
      "Cache-Control": "public, max-age=86400, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
