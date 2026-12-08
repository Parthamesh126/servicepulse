import { readFileSync } from 'node:fs';

const fields = ['date', 'service', 'region', 'requests', 'errors', 'p95_ms', 'cost_usd'];
export const DAY = 86400000;
export function validDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}
export function prepareData(raw) {
  if (!Array.isArray(raw) || !raw.length) throw new Error('Dataset must be a nonempty array.');
  const issues = [];
  const seen = new Set();
  const groups = new Map();
  raw.forEach((row, index) => {
    const sourceRow = index + 1;
    if (!row || typeof row !== 'object' || typeof row.service !== 'string' || typeof row.region !== 'string') {
      throw new Error(`Invalid dataset record at row ${sourceRow}.`);
    }
    const numeric = ['requests', 'errors', 'cost_usd'].every((key) => typeof row[key] === 'number' && Number.isFinite(row[key]));
    if (!validDate(row.date) || !row.service?.trim() || !row.region?.trim() || !numeric
      || !Number.isInteger(row.requests) || !Number.isInteger(row.errors) || row.requests < 0
      || row.errors < 0 || row.errors > row.requests
      || !(row.p95_ms === null || (Number.isFinite(row.p95_ms) && row.p95_ms >= 0))) {
      throw new Error(`Invalid dataset record at row ${sourceRow}.`);
    }
    const service = row.service.trim().toLowerCase();
    const issue = (type, message) => issues.push({ type, message, date: row.date, service, sourceRow });
    const fingerprint = JSON.stringify(fields.map((key) => row[key]));
    if (seen.has(fingerprint)) { issue('duplicate', 'Exact duplicate excluded from all calculations.'); return; }
    seen.add(fingerprint);
    const record = { ...row, service, originalService: row.service, sourceRow };
    const key = JSON.stringify([row.date, service, row.region]);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(record);
  });
  const records = [];
  for (const group of groups.values()) {
    let accepted = group;
    if (group.length > 1) {
      const canonical = group.filter((r) => r.originalService === r.service);
      // Explicit assignment assumption: prefer a unique literal canonical identifier.
      // This retains payments-api and quarantines Payments-API without relabeling it.
      accepted = canonical.length === 1 ? canonical : [];
      for (const row of group.filter((r) => !accepted.includes(r))) issues.push({
        type: 'conflict', date: row.date, service: row.service, sourceRow: row.sourceRow,
        message: `Conflicting record "${row.originalService}" quarantined. ${accepted.length ? 'Unique canonical spelling retained.' : 'No unique canonical record; group quarantined.'}`,
      });
    }
    for (const row of accepted) {
      records.push(row);
      if (row.p95_ms === null) issues.push({ type: 'latency', date: row.date, service: row.service, sourceRow: row.sourceRow, message: 'Daily p95 unavailable; other metrics retained.' });
      if (row.cost_usd < 0) issues.push({ type: 'cost', date: row.date, service: row.service, sourceRow: row.sourceRow, message: 'Negative cost excluded only from nonnegative spend and unit-cost metrics.' });
    }
  }
  records.sort((a, b) => a.date.localeCompare(b.date) || a.service.localeCompare(b.service));
  const dates = raw.map((r) => r.date).sort();
  return { records, issues, rawCount: raw.length, services: [...new Set(raw.map((r) => r.service.trim().toLowerCase()))].sort(), from: dates[0], to: dates.at(-1) };
}
export function loadData() {
  return prepareData(JSON.parse(readFileSync(new URL('../service-usage.json', import.meta.url), 'utf8')));
}
