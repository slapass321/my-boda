import { NextRequest, NextResponse } from "next/server";
import { getImmichShare, uploadToImmich } from "@/lib/immich";
import { checkRateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";

const IMMICH_MAX_FILES_PER_REQUEST = 5;

function maxFileBytes(): number {
  const mb = Number(process.env.IMMICH_MAX_UPLOAD_MB);
  return (Number.isFinite(mb) && mb > 0 ? mb : 200) * 1024 * 1024;
}

function isMedia(file: File): boolean {
  if (file.type) return file.type.startsWith("image/") || file.type.startsWith("video/");
  return /\.(jpe?g|png|gif|webp|heic|heif|avif|dng|raw|mp4|mov|m4v|webm|3gp)$/i.test(file.name);
}

/**
 * The reverse proxy appends the real peer address to X-Forwarded-For, so the
 * right-most entry is the only one a caller can't spoof.
 */
function uploaderIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",").map((s) => s.trim()).filter(Boolean);
  return forwarded?.at(-1) || req.headers.get("x-real-ip")?.trim() || "unknown";
}

/** Public: forwards guest photos/videos to the shared Immich album. */
export async function POST(req: NextRequest) {
  const share = getImmichShare();
  if (!share) return NextResponse.json({ error: "not_configured" }, { status: 404 });

  const limit = checkRateLimit(`immich-upload:${uploaderIp(req)}`, { maxAttempts: 60, windowMs: 10 * 60_000 });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "rate_limited" },
      { status: 429, headers: { "Retry-After": String(Math.ceil(limit.retryAfterMs / 1000)) } }
    );
  }

  const maxBytes = maxFileBytes();
  const contentLength = Number(req.headers.get("content-length"));
  if (!req.headers.get("content-length") || !Number.isFinite(contentLength)) {
    return NextResponse.json({ error: "length_required" }, { status: 411 });
  }
  if (contentLength > maxBytes * IMMICH_MAX_FILES_PER_REQUEST) {
    return NextResponse.json({ error: "payload_too_large" }, { status: 413 });
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "invalid_form" }, { status: 400 });
  }

  const files = form.getAll("files").filter((f): f is File => f instanceof File);
  if (files.length === 0) return NextResponse.json({ error: "no_files" }, { status: 400 });
  if (files.length > IMMICH_MAX_FILES_PER_REQUEST) return NextResponse.json({ error: "too_many_files" }, { status: 400 });

  const data: Array<{ index: number; id: string; status: string }> = [];
  const failures: Array<{ index: number; code: string }> = [];
  for (const [index, file] of files.entries()) {
    if (file.size > maxBytes) {
      failures.push({ index, code: "too_large" });
      continue;
    }
    if (!isMedia(file)) {
      failures.push({ index, code: "invalid_type" });
      continue;
    }
    try {
      const result = await uploadToImmich(share, file);
      data.push({ index, id: result.id, status: result.status });
    } catch {
      failures.push({ index, code: "upload_failed" });
    }
  }

  const status = data.length > 0 ? 201 : failures.some((f) => f.code === "upload_failed") ? 502 : 400;
  return NextResponse.json({ data, failures }, { status });
}
