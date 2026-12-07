import { convertCurrency } from "../src/currency";
import { suggestCategory } from "../src/categorize";
import { computeNextRun } from "../src/worker";

describe("Currency conversion", () => {
  it("returns exact amount when currencies match", () => {
    expect(convertCurrency(250.5, "INR", "INR")).toBe(250.5);
  });

  it("converts USD to INR and back cleanly", () => {
    const inr = convertCurrency(10, "USD", "INR");
    expect(inr).toBe(845);
    const usd = convertCurrency(845, "INR", "USD");
    expect(usd).toBe(10);
  });

  it("converts EUR to INR via USD pivot", () => {
    const inr = convertCurrency(92, "EUR", "INR");
    expect(inr).toBe(8450);
  });
});

describe("Auto-categorization", () => {
  it("matches deterministic keyword rules", () => {
    expect(suggestCategory("Uber Airport Ride")).toBe("Transport");
    expect(suggestCategory("Swiggy Dinner Order")).toBe("Food");
    expect(suggestCategory("Amazon Prime Order")).toBe("Shopping");
    expect(suggestCategory("Monthly Apartment Rent")).toBe("Housing");
  });

  it("falls back to ML token scoring stub", () => {
    expect(suggestCategory("Evening bakery snack")).toBe("Food");
    expect(suggestCategory("Highway toll transit")).toBe("Transport");
  });

  it("returns null for unknown descriptions", () => {
    expect(suggestCategory("Misc transfer 12345")).toBeNull();
    expect(suggestCategory("")).toBeNull();
  });
});

describe("Recurring schedule calculation", () => {
  it("advances monthly, weekly, and daily patterns", () => {
    const base = new Date("2026-01-15T06:00:00.000Z");
    expect(computeNextRun("monthly:15", base).toISOString().slice(0, 10)).toBe("2026-02-15");
    expect(computeNextRun("weekly:1", base).toISOString().slice(0, 10)).toBe("2026-01-22");
    expect(computeNextRun("daily", base).toISOString().slice(0, 10)).toBe("2026-01-16");
  });
});
