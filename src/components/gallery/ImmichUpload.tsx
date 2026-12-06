"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import type { Dictionary } from "@/lib/i18n";

type Status = "ready" | "uploading" | "done" | "error";
type Item = { id: number; file: File; status: Status; error?: string };

function errorText(code: string | undefined, messages: Dictionary["gallery"]): string {
  switch (code) {
    case "too_large":
    case "payload_too_large":
      return messages.errors.tooLargeMedia;
    case "invalid_type":
      return messages.errors.invalidType;
    case "rate_limited":
      return messages.errors.rateLimited;
    default:
      return messages.errors.uploadFailed;
  }
}

export function ImmichUpload({ messages }: { messages: Dictionary["gallery"] }) {
  const router = useRouter();
  const inputId = useId();
  const [items, setItems] = useState<Item[]>([]);
  const [uploading, setUploading] = useState(false);

  function update(id: number, patch: Partial<Item>) {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  async function upload(files: File[]) {
    if (files.length === 0) return;
    const base = Date.now();
    const queued = files.map((file, i) => ({ id: base + i, file, status: "ready" as Status }));
    setItems((prev) => [...queued, ...prev]);
    setUploading(true);
    let succeeded = 0;
    // One file per request keeps each body small and gives per-file progress.
    for (const item of queued) {
      update(item.id, { status: "uploading" });
      const form = new FormData();
      form.append("files", item.file, item.file.name);
      try {
        const res = await fetch("/api/v1/immich/upload", { method: "POST", body: form });
        const body = (await res.json().catch(() => ({}))) as { error?: string; failures?: Array<{ code: string }> };
        if (res.ok) {
          succeeded++;
          update(item.id, { status: "done" });
        } else {
          const error = errorText(body.failures?.[0]?.code ?? body.error, messages);
          update(item.id, { status: "error", error });
          if (res.status === 429) {
            const pending = new Set(queued.slice(queued.indexOf(item) + 1).map((q) => q.id));
            setItems((prev) => prev.map((p) => (pending.has(p.id) ? { ...p, status: "error", error } : p)));
            break;
          }
        }
      } catch {
        update(item.id, { status: "error", error: messages.errors.uploadFailed });
      }
    }
    setUploading(false);
    if (succeeded > 0) router.refresh();
  }

  return (
    <div className="rounded border bg-white p-4">
      <h2 className="text-sm font-semibold">{messages.uploadTitle}</h2>
      <p className="mt-1 text-xs text-stone-500">{messages.immichUploadHint}</p>
      <div className="mt-3">
        <label
          htmlFor={inputId}
          aria-disabled={uploading}
          className={`inline-block cursor-pointer rounded px-4 py-2 text-sm font-medium text-white ${uploading ? "opacity-50" : ""}`}
          style={{ backgroundColor: "var(--accent)" }}
        >
          {uploading ? messages.uploading : messages.chooseMedia}
        </label>
        <input
          id={inputId}
          type="file"
          accept="image/*,video/*"
          multiple
          disabled={uploading}
          className="sr-only"
          onChange={(event) => {
            const files = Array.from(event.target.files ?? []);
            event.target.value = "";
            void upload(files);
          }}
        />
      </div>
      {items.length > 0 && (
        <ul aria-live="polite" className="mt-4 divide-y rounded border text-xs">
          {items.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 px-3 py-2">
              <span className="truncate">{item.file.name}</span>
              <span
                className={
                  item.status === "error" ? "text-red-600" : item.status === "done" ? "text-green-700" : "text-stone-500"
                }
              >
                {item.status === "ready" && messages.preparing}
                {item.status === "uploading" && messages.uploading}
                {item.status === "done" && messages.done}
                {item.status === "error" && item.error}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
