"use client";

import { useEffect, useState, type FormEvent } from "react";
import { parseMemberLines } from "@/lib/csvImport";

type HouseholdRow = {
  id: string;
  label: string;
  inviteCode: string;
  maxGuests: number;
  guests: { id: string; name: string }[];
};

/**
 * Admin panel for inviting guests: add a household by hand, or import a CSV.
 * Each household gets an invite code that guests enter with their name on /rsvp.
 */
export function InvitationManager() {
  const [households, setHouseholds] = useState<HouseholdRow[]>([]);
  const [label, setLabel] = useState("");
  const [members, setMembers] = useState("");
  const [maxGuests, setMaxGuests] = useState(2);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);

  async function load() {
    try {
      const r = await fetch("/api/v1/households");
      if (r.ok) {
        const d = await r.json();
        setHouseholds(Array.isArray(d.data) ? d.data : []);
      }
    } catch {
      // Leave the current list in place; the next action will surface errors.
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function addHousehold(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setErrors([]);
    setMessage(null);
    const people = parseMemberLines(members);
    try {
      const res = await fetch("/api/v1/households", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: label.trim(), maxGuests, members: people }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrors([typeof d.error === "string" ? d.error : "Check the household details and try again."]);
      } else {
        setMessage(`Invite code for ${d.data.label}: ${d.data.inviteCode}`);
        setLabel("");
        setMembers("");
        setMaxGuests(2);
        await load();
      }
    } catch {
      setErrors(["Network error. Please try again."]);
    } finally {
      setBusy(false);
    }
  }

  async function importCsv(file: File) {
    setBusy(true);
    setErrors([]);
    setMessage(null);
    try {
      const csv = await file.text();
      const res = await fetch("/api/v1/guests/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csv }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        const details = Array.isArray(d.details) ? d.details : [];
        setErrors([d.error ?? "Import failed", ...details]);
      } else {
        setMessage(`Imported ${d.data.length} household${d.data.length === 1 ? "" : "s"}.`);
        await load();
      }
    } catch {
      setErrors(["Could not read or upload the file."]);
    } finally {
      setBusy(false);
    }
  }

  const inputCls = "w-full rounded border px-3 py-2 text-sm";

  return (
    <section aria-label="Invitations" className="flex flex-col gap-6 rounded border p-4">
      <h2 className="font-bold">Invitations</h2>

      <form onSubmit={addHousehold} className="flex flex-col gap-3">
        <h3 className="text-sm font-medium">Add a household</h3>
        <label className="flex flex-col gap-1 text-sm">
          Household label
          <input className={inputCls} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Smith family" required />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Guests (one per line: Name, or Name, email)
          <textarea
            className={inputCls}
            rows={3}
            value={members}
            onChange={(e) => setMembers(e.target.value)}
            placeholder={"Alice Smith, alice@example.com\nBob Smith"}
            required
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Max people who can RSVP
          <input
            className={inputCls}
            type="number"
            min={1}
            max={10}
            value={maxGuests}
            onChange={(e) => setMaxGuests(Number(e.target.value))}
          />
        </label>
        <button
          type="submit"
          disabled={busy}
          className="self-start rounded bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          Create invite code
        </button>
      </form>

      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-medium">Import from CSV</h3>
        <p className="text-xs text-gray-600">
          Columns: name (required), email, category, household, plusOne (yes/no), plusOneName. Rows with the same household share one code.
        </p>
        <input
          type="file"
          accept=".csv,text/csv"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) importCsv(file);
          }}
          className="text-sm"
        />
      </div>

      {message && <p role="status" className="text-sm text-green-700">{message}</p>}
      {errors.length > 0 && (
        <div role="alert" className="text-sm text-red-600">
          {errors.map((err) => (
            <p key={err}>{err}</p>
          ))}
        </div>
      )}

      <div className="overflow-x-auto rounded border">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-3 py-2 font-medium">Household</th>
              <th className="px-3 py-2 font-medium">Invite code</th>
              <th className="px-3 py-2 font-medium">Guests</th>
              <th className="px-3 py-2 font-medium">Max RSVPs</th>
            </tr>
          </thead>
          <tbody>
            {households.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-3 py-6 text-center text-gray-500">No households yet</td>
              </tr>
            ) : (
              households.map((h) => (
                <tr key={h.id} className="border-t">
                  <td className="px-3 py-2">{h.label}</td>
                  <td className="px-3 py-2 font-mono">{h.inviteCode}</td>
                  <td className="px-3 py-2">{h.guests.map((g) => g.name).join(", ")}</td>
                  <td className="px-3 py-2">{h.maxGuests}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default InvitationManager;
