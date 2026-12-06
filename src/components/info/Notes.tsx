import type { Note } from "@/lib/config";
import { Card } from "@/components/ui/Card";

export function Notes({ items, className = "" }: { items: Note[]; className?: string }) {
  if (!items || items.length === 0) return null;
  return (
    <div className={`grid gap-4 sm:grid-cols-2 ${className}`}>
      {items.map((note, idx) => (
        <Card key={`${note.title}-${idx}`} className="p-5 text-left">
          <h3 className="font-medium">{note.title}</h3>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-stone-600">{note.body}</p>
        </Card>
      ))}
    </div>
  );
}
