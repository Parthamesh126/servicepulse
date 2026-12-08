export const number = (value) => value == null ? '—' : new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(value);
export const decimal = (value, digits = 2) => value == null ? '—' : value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
export const money = (value) => value == null ? '—' : `$${decimal(value)}`;
export const pct = (value) => value == null ? '—' : `${decimal(value, 3)}%`;
export const dateLabel = (date) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
export const compact = (value) => new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
export function changeLabel(comparison, baseline) {
  if (comparison?.changePct == null) return baseline === 0 ? 'Zero baseline · change unavailable' : 'Comparison unavailable';
  return `${comparison.changePct > 0 ? '+' : ''}${decimal(comparison.changePct, 1)}%${comparison.multiplier == null ? '' : ` · ${decimal(comparison.multiplier)}× baseline`}`;
}
