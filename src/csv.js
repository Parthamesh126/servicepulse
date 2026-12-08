import { number, money, pct } from './format.js';

export function csvCell(value) {
  const text = String(value ?? '');
  // Quoting protects separators; the apostrophe also prevents spreadsheet formulas.
  const safe = /^[\s]*[=+@-]|^[\t\r\n]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function serviceBreakdownCsv(rows) {
  const header = ['Service', 'Requests', 'Errors', 'Weighted error rate', 'Median daily p95', 'Cost per 1,000 requests', 'Service-day coverage', 'Latency coverage', 'Cost coverage'];
  const records = rows.map((row) => [row.service, number(row.requests), number(row.errors), pct(row.errorRatePct),
    row.medianDailyP95Ms == null ? 'Unavailable' : `${number(row.medianDailyP95Ms)} ms`, money(row.costPer1000Requests),
    `${row.observedDays}/${row.expectedDays} days`, `${row.latencyObservedDays}/${row.expectedDays}`, `${row.costObservedDays}/${row.expectedDays}`]);
  return [header, ...records].map((record) => record.map(csvCell).join(',')).join('\r\n');
}
