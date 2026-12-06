import { parseGuestCsv, parseMemberLines } from "@/lib/csvImport";
import { householdCreateSchema } from "@/lib/validators";

describe("parseMemberLines", () => {
  it("parses name-only and name+email lines and skips blanks", () => {
    expect(parseMemberLines("Alice, alice@x.com\n\nBob\n")).toEqual([
      { name: "Alice", email: "alice@x.com" },
      { name: "Bob", email: null },
    ]);
  });
});

describe("parseGuestCsv", () => {
  it("groups rows by household and sums headcount", () => {
    const csv = [
      "name,email,category,household,plusOne,plusOneName",
      "Alice Smith,alice@example.com,family,Smith family,yes,Dan Smith",
      "Bob Smith,,family,Smith family,no,",
      "Carol,carol@example.com,friends,,no,",
    ].join("\n");

    const result = parseGuestCsv(csv);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.households).toHaveLength(2);

    const smith = result.households[0];
    expect(smith.label).toBe("Smith family");
    expect(smith.maxGuests).toBe(3); // Alice + her plus-one + Bob
    expect(smith.members).toHaveLength(2);
    expect(smith.members[0].plusOneName).toBe("Dan Smith");
    expect(smith.members[1].email).toBeNull();

    const carol = result.households[1];
    expect(carol.label).toBe("Carol");
    expect(carol.maxGuests).toBe(1);
  });

  it("reports the line number of an invalid row and rejects the whole file", () => {
    const result = parseGuestCsv("name,email\n,a@x.com\nBob,b@x.com");
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.some((e) => e.startsWith("Row 2:"))).toBe(true);
  });

  it("requires a name column", () => {
    const result = parseGuestCsv("email\na@x.com");
    expect(result).toEqual({ ok: false, errors: ["Missing required column: name"] });
  });

  it("rejects duplicate emails case-insensitively", () => {
    const result = parseGuestCsv("name,email\nA,a@x.com\nB,A@x.com");
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toContain("Row 3: duplicate email A@x.com");
  });

  it("rejects a file with only a header", () => {
    expect(parseGuestCsv("name")).toEqual({ ok: false, errors: ["No guest rows found"] });
  });
});

describe("householdCreateSchema", () => {
  it("requires at least one member", () => {
    expect(householdCreateSchema.safeParse({ label: "X", members: [] }).success).toBe(false);
  });

  it("accepts a valid household and defaults category and maxGuests", () => {
    const r = householdCreateSchema.safeParse({ label: "X", members: [{ name: "Ann" }] });
    expect(r.success).toBe(true);
    if (!r.success) return;
    expect(r.data.maxGuests).toBe(2);
    expect(r.data.members[0].category).toBe("family");
  });
});
