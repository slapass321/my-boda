import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/requireAdmin";
import { parseGuestCsv } from "@/lib/csvImport";
import { householdService, ConflictError } from "@/lib/services/householdService";

/**
 * POST { csv: string } → creates one household (and invite code) per group.
 * Validation is all-or-nothing: a bad row returns 400 with every problem listed.
 */
export async function POST(req: NextRequest) {
  const guard = requireRole(req, "COUPLE", "PLANNER", "SYSADMIN");
  if (guard) return guard;
  try {
    const body = await req.json().catch(() => null);
    const csv = typeof body?.csv === "string" ? body.csv : null;
    if (csv === null) {
      return NextResponse.json({ error: "Expected a JSON body with a csv string" }, { status: 400 });
    }

    const result = parseGuestCsv(csv);
    if (!result.ok) {
      return NextResponse.json({ error: "Invalid CSV", details: result.errors }, { status: 400 });
    }

    const created = await householdService.importHouseholds(result.households);
    return NextResponse.json(
      {
        data: created.map((h) => ({
          id: h.id,
          label: h.label,
          inviteCode: h.inviteCode,
          guests: h.guests.length,
        })),
      },
      { status: 201 }
    );
  } catch (e) {
    if (e instanceof ConflictError) {
      return NextResponse.json({ error: e.message }, { status: 409 });
    }
    console.error(e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
