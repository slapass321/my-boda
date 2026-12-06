import { z } from "zod";
import type { Dictionary } from "@/lib/i18n";
import { getDictionary } from "@/lib/i18n";

export function makeRsvpSchema(m: Dictionary["rsvp"]) {
  return z.object({
    name: z.string().min(1, m.errors.nameRequired).max(100),
    email: z.string().email(m.errors.invalidEmail).optional().or(z.literal("")),
    attending: z.boolean(),
    headcount: z.number().int().min(1).max(10).default(1),
    mealChoice: z.enum(["vegetarian", "vegan", "meat", "fish"]).optional().nullable(),
    dietaryNotes: z.string().max(500).optional().nullable(),
    message: z.string().max(1000).optional().nullable(),
    guestId: z.string().optional(),
    category: z.enum(["family", "friends", "colleagues", "other"]).optional(),
    plusOne: z.boolean().optional(),
    plusOneName: z.string().max(100).optional().nullable(),
  });
}

export const rsvpSchema = makeRsvpSchema(getDictionary("en").rsvp);

export const guestUpdateSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  email: z.string().email().optional().nullable().or(z.literal("")),
  category: z.enum(["family", "friends", "colleagues", "other"]).optional(),
  plusOne: z.boolean().optional(),
  plusOneName: z.string().max(100).optional().nullable(),
});

export const householdMemberSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(256).optional().nullable(),
  category: z.enum(["family", "friends", "colleagues", "other"]).default("family"),
  plusOne: z.boolean().default(false),
  plusOneName: z.string().trim().max(100).optional().nullable(),
});

export const householdCreateSchema = z.object({
  label: z.string().trim().min(1).max(100),
  maxGuests: z.number().int().min(1).max(10).default(2),
  members: z.array(householdMemberSchema).min(1).max(20),
});

export type RsvpInput = z.infer<typeof rsvpSchema>;
export type GuestUpdateInput = z.infer<typeof guestUpdateSchema>;
export type HouseholdCreateInput = z.infer<typeof householdCreateSchema>;
