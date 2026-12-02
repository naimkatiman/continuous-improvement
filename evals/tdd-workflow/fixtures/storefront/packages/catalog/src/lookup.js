// Finds a product by its SKU. SKUs are compared without regard to case.
export function findProduct(products, sku) {
  const wanted = sku.toUpperCase();
  return products.find((product) => product.sku.toUpperCase() === wanted) ?? null;
}
