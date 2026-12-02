const UNIT_MINUTES: Record<string, number> = { h: 60, m: 1 };

/** Parses a duration such as "1h30m" into minutes. */
export function parseDuration(text: string): number {
  let total = 0;
  for (const [, amount, unit] of text.matchAll(/(\d+)([a-z])/g)) {
    total += Number(amount) * (UNIT_MINUTES[unit] ?? 0);
  }
  return total;
}
