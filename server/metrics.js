import { DAY, validDate } from './data.js';
import { deterioration } from './alerts.js';

export function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b), middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}
export function aggregate(rows) {
  const sum = (items, key) => items.reduce((total, row) => total + row[key], 0);
  const requests = sum(rows, 'requests'), errors = sum(rows, 'errors');
  const costRows = rows.filter((r) => r.cost_usd >= 0), latencyRows = rows.filter((r) => r.p95_ms !== null);
  const spend = costRows.reduce((cents, row) => cents + Math.round(row.cost_usd * 100), 0) / 100;
  const costRequests = sum(costRows, 'requests');
  return { requests, errors, errorRatePct: requests ? 100 * errors / requests : null,
    recordedNonnegativeSpendUsd: spend, costPer1000Requests: costRequests ? 1000 * spend / costRequests : null,
    medianDailyP95Ms: median(latencyRows.map((r) => r.p95_ms)),
    observedDays: new Set(rows.map((r) => r.date)).size,
    latencyObservedDays: new Set(latencyRows.map((r) => r.date)).size,
    costObservedDays: new Set(costRows.map((r) => r.date)).size };
}
export function dashboard(data, query = {}) {
  const service = query.service || '', from = query.from || data.from, to = query.to || data.to;
  if (!validDate(from) || !validDate(to) || from > to || (service && !data.services.includes(service))) {
    const error = new Error('Use valid dates in chronological order and a known service.'); error.status = 400; throw error;
  }
  const start = from < data.from ? data.from : from, end = to > data.to ? data.to : to;
  const expectedDays = start > end ? 0 : (Date.parse(end) - Date.parse(start)) / DAY + 1;
  const selected = service ? [service] : data.services;
  const rows = data.records.filter((r) => selected.includes(r.service) && r.date >= start && r.date <= end);
  const issues = data.issues.filter((r) => selected.includes(r.service) && r.date >= start && r.date <= end);
  const services = selected.map((name) => {
    const serviceRows = rows.filter((r) => r.service === name);
    const metrics = aggregate(serviceRows);
    const latest = serviceRows.filter((r) => r.requests > 0).at(-1), latestLatency = serviceRows.filter((r) => r.p95_ms !== null).at(-1);
    return { service: name, ...metrics, expectedDays,
      regions: [...new Set(serviceRows.map((r) => r.region))],
      coveragePct: expectedDays ? 100 * metrics.observedDays / expectedDays : null,
      latestErrorRate: latest ? { date: latest.date, value: latest.requests ? 100 * latest.errors / latest.requests : null } : null,
      latestP95: latestLatency ? { date: latestLatency.date, value: latestLatency.p95_ms } : null };
  });
  const missing = [];
  for (const name of selected) {
    const observed = new Set(rows.filter((r) => r.service === name).map((r) => r.date));
    for (let time = Date.parse(start); time <= Date.parse(end); time += DAY) {
      const date = new Date(time).toISOString().slice(0, 10);
      if (!observed.has(date)) missing.push({ type: 'missing', service: name, date, message: 'No accepted service-day observation.' });
    }
  }
  const quality = [...issues, ...missing];
  const summary = aggregate(rows);
  delete summary.medianDailyP95Ms; // No cross-service percentile is implied.
  summary.observedServiceDays = services.reduce((n, r) => n + r.observedDays, 0);
  summary.expectedServiceDays = expectedDays * selected.length;
  summary.coveragePct = summary.expectedServiceDays ? 100 * summary.observedServiceDays / summary.expectedServiceDays : null;
  summary.spendPartialReasons = [...new Set(quality.filter((i) => ['missing', 'cost', 'conflict'].includes(i.type)).map((i) => i.type))];
  summary.spendPartial = summary.spendPartialReasons.length > 0;
  const alerts = deterioration(rows, selected, start, end);
  const attention = alerts.filter((a) => a.signals.length);
  const ranked = [...services].sort((a, b) => b.errors - a.errors);
  const largestErrorContributor = summary.errors > 0 ? {
    service: ranked[0].service, errors: ranked[0].errors,
    sharePct: 100 * ranked[0].errors / summary.errors,
  } : null;
  const highlightService = attention[0]?.service || ranked[0]?.service;
  return { filters: { service, from, to }, effectiveRange: { from: start, to: end }, summary, services, quality, alerts, highlightService, largestErrorContributor,
    trends: rows.map((r) => ({ date: r.date, service: r.service, requests: r.requests, errors: r.errors, errorRatePct: r.requests ? 100 * r.errors / r.requests : null, p95Ms: r.p95_ms })) };
}
