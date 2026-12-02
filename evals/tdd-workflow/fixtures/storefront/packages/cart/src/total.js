// Prices are integer cents.

export function lineTotal(line) {
  return line.unitPrice * line.quantity;
}

export function cartTotal(lines) {
  return lines.reduce((sum, line) => sum + lineTotal(line), 0);
}
