import { prisma } from "@/lib/prisma";
import { generateInviteCode } from "@/lib/inviteCodes";
import { householdRepository } from "@/lib/repositories/householdRepository";
import type { HouseholdCreateInput } from "@/lib/validators";
import type { Prisma } from "@prisma/client";

/** Raised when an email or invite code would violate a unique constraint. */
export class ConflictError extends Error {}

function toHouseholdData(input: HouseholdCreateInput, inviteCode: string): Prisma.HouseholdCreateInput {
  return {
    label: input.label,
    inviteCode,
    maxGuests: input.maxGuests,
    guests: {
      create: input.members.map((m) => ({
        name: m.name,
        email: m.email ? m.email.toLowerCase() : null,
        category: m.category,
        plusOne: m.plusOne,
        plusOneName: m.plusOne ? m.plusOneName || null : null,
      })),
    },
  };
}

function translateUniqueError(e: unknown): unknown {
  if (typeof e === "object" && e !== null && "code" in e && (e as { code?: string }).code === "P2002") {
    const target = String((e as { meta?: { target?: unknown } }).meta?.target ?? "");
    if (target.includes("email")) return new ConflictError("A guest with this email already exists");
    return new ConflictError("Invite code clash, please try again");
  }
  return e;
}

export const householdService = {
  list() {
    return householdRepository.list();
  },

  async createHousehold(input: HouseholdCreateInput) {
    try {
      return await householdRepository.create(toHouseholdData(input, generateInviteCode()));
    } catch (e) {
      throw translateUniqueError(e);
    }
  },

  /** Creates every household in one transaction: all of them or none. */
  async importHouseholds(inputs: HouseholdCreateInput[]) {
    try {
      return await prisma.$transaction(async (tx) => {
        const created = [];
        for (const input of inputs) {
          created.push(await householdRepository.create(toHouseholdData(input, generateInviteCode()), tx));
        }
        return created;
      });
    } catch (e) {
      throw translateUniqueError(e);
    }
  },
};
