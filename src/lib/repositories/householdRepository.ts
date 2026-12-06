import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import type { DbClient } from "@/lib/repositories/guestRepository";

/**
 * Repository for Household persistence. Only place that calls
 * `client.household.*` directly; the service layer owns transactions.
 */
export const householdRepository = {
  list(client: DbClient = prisma) {
    return client.household.findMany({
      orderBy: { createdAt: "asc" },
      include: {
        guests: {
          select: { id: true, name: true, email: true, category: true, plusOne: true, plusOneName: true },
        },
      },
    });
  },

  create(data: Prisma.HouseholdCreateInput, client: DbClient = prisma) {
    return client.household.create({
      data,
      include: { guests: { select: { id: true, name: true, email: true } } },
    });
  },
};
