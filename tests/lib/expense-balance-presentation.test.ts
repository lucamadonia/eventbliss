import { describe, expect, it } from "vitest";
import { groupSettled, personalBalance } from "@/lib/expenses-v2/balance-presentation";

describe("expense balance presentation", () => {
  const row = (net_balance: number, participant_id = "me") => ({ net_balance, participant_id });
  it("preserves signed amounts and a genuine zero", () => {
    for (const n of [24.5, -12.34, 0]) expect(personalBalance([row(n)], "me")).toBe(n);
    expect(personalBalance([row(-0.003)], "me")).toBe(0);
  });
  it("does not turn unresolved, missing, invalid or ambiguous balances into zero", () => {
    expect(personalBalance(undefined, "me")).toBeNull();
    expect(personalBalance([row(0)], undefined)).toBeNull();
    for (const rows of [[], [row(0, "other")], [row(NaN)], [row(0), row(2)]]) {
      expect(personalBalance(rows, "me")).toBeNull();
    }
  });
  it("distinguishes a settled person from a settled group", () => {
    const people = [{ id: "me" }, { id: "other" }];
    expect(groupSettled(undefined, people)).toBe(false);
    expect(groupSettled([], [])).toBe(false);
    expect(groupSettled([row(0)], people)).toBe(false);
    expect(groupSettled([row(0), row(3, "other")], people)).toBe(false);
    expect(groupSettled([row(0), row(0, "other")], people)).toBe(true);
  });
});
