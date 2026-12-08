import { DAY } from './data.js';
import { aggregate } from './metrics.js';

export function comparison(recent, baseline) {
  if (recent == null || baseline == null) return { multiplier: null, changePct: null };
  if (baseline === 0) return { multiplier: null, changePct: recent === 0 ? 0 : null };
  return { multiplier: recent / baseline, changePct: 100 * (recent - baseline) / baseline };
}

export function deterioration(records, services, from, to) {
  const date = (offset) => new Date(Date.parse(to) - offset * DAY).toISOString().slice(0, 10);
  const recentFrom = date(6), baselineFrom = date(13), baselineTo = date(7);
  return services.map((service) => {
    const rows = records.filter((r) => r.service === service);
    const recentRows = rows.filter((r) => r.date >= recentFrom && r.date <= to);
    const baselineRows = rows.filter((r) => r.date >= baselineFrom && r.date <= baselineTo);
    const recent = aggregate(recentRows), baseline = aggregate(baselineRows);
    const enough = from <= baselineFrom && recent.observedDays >= 5 && baseline.observedDays >= 5
      && recent.requests >= 10000 && baseline.requests >= 10000;
    const latencyEnough = enough && recent.latencyObservedDays >= 5 && baseline.latencyObservedDays >= 5;
    const signals = [];
    if (enough && recent.errors >= 100 && recent.errorRatePct - baseline.errorRatePct >= 0.2
      && (baseline.errorRatePct === 0 || recent.errorRatePct >= 1.5 * baseline.errorRatePct)) signals.push('errors');
    if (latencyEnough && recent.medianDailyP95Ms - baseline.medianDailyP95Ms >= 100
      && recent.medianDailyP95Ms >= 1.5 * baseline.medianDailyP95Ms) signals.push('latency');
    return { service, regions: [...new Set(rows.map((r) => r.region))],
      comparisons: { errors: comparison(recent.errorRatePct, baseline.errorRatePct),
        latency: comparison(recent.medianDailyP95Ms, baseline.medianDailyP95Ms),
        requests: comparison(recent.requests, baseline.requests) },
      evaluated: enough, latencyEvaluated: latencyEnough, signals, recent, baseline,
      recentFrom, recentTo: to, baselineFrom, baselineTo };
  });
}
