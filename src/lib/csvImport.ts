import Papa from "papaparse";
import {
  householdCreateSchema,
  householdMemberSchema,
  type HouseholdCreateInput,
} from "@/lib/validators";

export const MAX_IMPORT_ROWS = 500;
export const MAX_IMPORT_CHARS = 1_000_000;

export type CsvImportResult =
  | { ok: true; households: HouseholdCreateInput[] }
  | { ok: false; errors: string[] };

/**
 * Parse the one-per-line form used by the "add household" box:
 *   "Alice Smith"            → { name: "Alice Smith", email: null }
 *   "Alice Smith, a@x.com"   → { name: "Alice Smith", email: "a@x.com" }
 * Blank lines are ignored. Extra comma-separated fields are dropped.
 */
export function parseMemberLines(text: string): Array<{ name: string; email: string | null }> {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [name, email] = line.split(",").map((s) => s.trim());
      return { name: name ?? "", email: email ? email : null };
    });
}

const truthy = (v: string) => ["yes", "y", "true", "1"].includes(v.toLowerCase());

/**
 * Parse a guest CSV. Recognised headers (case-insensitive):
 *   name (required), email, category, household, plusOne, plusOneName
 *
 * Rows that share a non-empty `household` value form one invite group.
 * Rows without one each get their own invite code.
 * A group's maxGuests is the number of people in it (members plus plus-ones), capped at 10.
 *
 * All-or-nothing: if any row is invalid, nothing is returned and every
 * problem is listed with its line number.
 */
export function parseGuestCsv(text: string): CsvImportResult {
  if (text.length > MAX_IMPORT_CHARS) {
    return { ok: false, errors: ["File is too large (max 1 MB)"] };
  }

  const parsed = Papa.parse<Record<string, string>>(text.trim(), {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim().toLowerCase(),
  });

  const errors: string[] = parsed.errors.map((e) => e.message);
  const fields = parsed.meta.fields ?? [];
  if (!fields.includes("name")) {
    return { ok: false, errors: [...errors, "Missing required column: name"] };
  }

  const rows = parsed.data;
  if (rows.length === 0) {
    return { ok: false, errors: ["No guest rows found"] };
  }
  if (rows.length > MAX_IMPORT_ROWS) {
    return { ok: false, errors: [`Too many rows (max ${MAX_IMPORT_ROWS})`] };
  }

  const groups = new Map<string, HouseholdCreateInput>();
  const seenEmails = new Set<string>();

  rows.forEach((raw, i) => {
    const line = i + 2; // header is line 1
    const get = (key: string) => (raw[key] ?? "").trim();
    const householdName = get("household");

    const member = householdMemberSchema.safeParse({
      name: get("name"),
      email: get("email") || null,
      category: get("category") ? get("category").toLowerCase() : undefined,
      plusOne: truthy(get("plusone")),
      plusOneName: get("plusonename") || null,
    });
    if (!member.success) {
      errors.push(`Row ${line}: ${member.error.issues[0]?.message ?? "invalid row"}`);
      return;
    }

    const m = member.data;
    if (m.email) {
      const key = m.email.toLowerCase();
      if (seenEmails.has(key)) {
        errors.push(`Row ${line}: duplicate email ${m.email}`);
        return;
      }
      seenEmails.add(key);
    }

    const groupKey = householdName || `__row_${i}`;
    let group = groups.get(groupKey);
    if (!group) {
      group = { label: householdName || m.name, maxGuests: 1, members: [] };
      groups.set(groupKey, group);
    }
    group.members.push(m);
  });

  const households = [...groups.values()].map((h) => ({
    ...h,
    maxGuests: Math.min(10, Math.max(1, h.members.reduce((n, m) => n + 1 + (m.plusOne ? 1 : 0), 0))),
  }));

  for (const h of households) {
    const r = householdCreateSchema.safeParse(h);
    if (!r.success) {
      errors.push(`Household "${h.label}": ${r.error.issues[0]?.message ?? "invalid"}`);
    }
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, households };
}
