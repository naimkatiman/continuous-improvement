import { describe, expect, it } from "vitest";
import { cartTotal, lineTotal } from "./total.js";

describe("lineTotal", () => {
  it("multiplies the unit price by the quantity", () => {
    expect(lineTotal({ sku: "MUG", unitPrice: 1250, quantity: 2 })).toBe(2500);
  });
});

describe("cartTotal", () => {
  it("adds up the lines", () => {
    const lines = [
      { sku: "MUG", unitPrice: 1250, quantity: 2 },
      { sku: "PEN", unitPrice: 399, quantity: 1 },
    ];
    expect(cartTotal(lines)).toBe(2899);
  });

  it("is zero for an empty cart", () => {
    expect(cartTotal([])).toBe(0);
  });
});
