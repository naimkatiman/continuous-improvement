import { describe, expect, it } from "vitest";
import { findProduct } from "./lookup.js";

const products = [
  { sku: "MUG", name: "Mug", unitPrice: 1250 },
  { sku: "PEN", name: "Pen", unitPrice: 399 },
];

describe("findProduct", () => {
  it("finds a product by SKU, whatever the case", () => {
    expect(findProduct(products, "pen").name).toBe("Pen");
  });

  it("is null for an unknown SKU", () => {
    expect(findProduct(products, "CUP")).toBeNull();
  });
});
