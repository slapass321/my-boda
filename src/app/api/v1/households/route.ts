import { NextRequest, NextResponse } from "next/server";
import { householdCreateSchema } from "@/lib/validators";
import { requireRole } from "@/lib/requireAdmin";
import { householdService, ConflictError } from "@/lib/services/householdService";

const STAFF = ["COUPLE", "PLANNER", "SYSADMIN"];

export async function GET(req: NextRequest) {
  const guard = requireRole(req, ...STAFF);
  if (guard) return guard;
  try {
    const data = await householdService.list();
    return NextResponse.json({ data });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const guard = requireRole(req, ...STAFF);
  if (guard) return guard;
  try {
    const body = await req.json().catch(() => null);
    const parsed = householdCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }
    const household = await householdService.createHousehold(parsed.data);
    return NextResponse.json({ data: household }, { status: 201 });
  } catch (e) {
    if (e instanceof ConflictError) {
      return NextResponse.json({ error: e.message }, { status: 409 });
    }
    console.error(e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
