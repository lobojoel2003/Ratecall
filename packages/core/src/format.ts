const usd0 = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});
const usd2 = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const int = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

/**
 * Formats a large dollar amount the way a newspaper would:
 * $612 million, $1.2 billion, $48,000.
 */
export function formatUsdLarge(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);
  if (abs >= 1e9) return `${sign}$${trimZeros((abs / 1e9).toFixed(abs >= 1e10 ? 1 : 2))} billion`;
  if (abs >= 1e6) return `${sign}$${trimZeros((abs / 1e6).toFixed(abs >= 1e8 ? 0 : 1))} million`;
  return `${sign}${usd0.format(abs)}`;
}

/** Formats a bill-sized amount with cents: $16.50. */
export function formatUsd(amount: number): string {
  // Avoid "-$0.00" for tiny negative rounding noise.
  const rounded = Math.round(amount * 100) / 100;
  return usd2.format(Object.is(rounded, -0) ? 0 : rounded);
}

/** Formats a signed change with an explicit plus sign: +$16.50 or -$2.10. */
export function formatUsdChange(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  if (rounded === 0) return usd2.format(0);
  return `${rounded > 0 ? '+' : '-'}${usd2.format(Math.abs(rounded))}`;
}

/** Formats a whole number with thousands separators. */
export function formatNumber(value: number): string {
  return int.format(value);
}

/** Formats a count of people compactly: 1.9 million, 830,000. */
export function formatCount(value: number): string {
  if (value >= 1e6) return `${trimZeros((value / 1e6).toFixed(1))} million`;
  return int.format(value);
}

/** Formats a percentage with one decimal where it matters: 12.5%, 8%. */
export function formatPercent(value: number): string {
  return `${trimZeros(value.toFixed(1))}%`;
}

/** Formats a $/unit price: $0.1290/kWh. */
export function formatRate(rate: number, unit: string): string {
  return `$${rate.toFixed(4)}/${unit}`;
}

function trimZeros(value: string): string {
  return value.includes('.') ? value.replace(/\.?0+$/, '') : value;
}
