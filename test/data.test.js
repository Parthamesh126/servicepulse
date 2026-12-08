import test from 'node:test';
import assert from 'node:assert/strict';
import { loadData, prepareData } from '../server/data.js';
import { aggregate, dashboard } from '../server/metrics.js';
import { deterioration, comparison } from '../server/alerts.js';

const row = (changes = {}) => ({ date: '2026-10-01', service: 'example', region: 'region-1', requests: 100, errors: 1, p95_ms: 100, cost_usd: 10, ...changes });

test('exact duplicate is removed without mutating source', () => {
  const raw = [row(), row()]; const before = JSON.stringify(raw);
  const data = prepareData(raw);
  assert.equal(data.records.length, 1);
  assert.equal(data.issues.filter((q) => q.type === 'duplicate').length, 1);
  assert.equal(JSON.stringify(raw), before);
});
test('normalization detects a conflict, keeps canonical spelling and quarantines alias', () => {
  const data = prepareData([row({ service: 'Example', requests: 500 }), row()]);
  assert.equal(data.records.length, 1);
  assert.equal(data.records[0].requests, 100);
  assert.equal(data.issues[0].type, 'conflict');
});
test('conflicts with no unique canonical winner are quarantined', () => {
  const data = prepareData([row(), row({ requests: 200 })]);
  assert.equal(data.records.length, 0);
  assert.equal(data.issues.filter((q) => q.type === 'conflict').length, 2);
});
test('null latency remains null and does not lower the median', () => {
  const data = prepareData([row({ p95_ms: null }), row({ date: '2026-10-02', p95_ms: 200 })]);
  assert.equal(data.records[0].p95_ms, null);
  assert.equal(aggregate(data.records).medianDailyP95Ms, 200);
  assert.equal(aggregate([data.records[0]]).medianDailyP95Ms, null);
  assert.equal(aggregate(data.records).requests, 200);
});
test('negative cost excludes only cost and matching request denominator', () => {
  const result = aggregate([row({ requests: 100, cost_usd: 10 }), row({ requests: 900, cost_usd: -20 })]);
  assert.equal(result.requests, 1000);
  assert.equal(result.errors, 2);
  assert.equal(result.recordedNonnegativeSpendUsd, 10);
  assert.equal(result.costPer1000Requests, 100);
});
test('error rate is weighted by requests and zero denominators are unavailable', () => {
  assert.equal(aggregate([row({ requests: 100, errors: 10 }), row({ requests: 900, errors: 0 })]).errorRatePct, 1);
  assert.equal(aggregate([]).errorRatePct, null);
  assert.equal(aggregate([]).costPer1000Requests, null);
});
test('inclusive date filtering, sorting, missing coverage and no synthetic records', () => {
  const data = prepareData([row({ date: '2026-10-03' }), row()]);
  assert.equal(data.records[0].date, '2026-10-01');
  const result = dashboard(data);
  assert.equal(result.trends.length, 2);
  assert.equal(result.summary.observedServiceDays, 2);
  assert.equal(result.summary.expectedServiceDays, 3);
  assert.equal(result.quality.filter((q) => q.type === 'missing').length, 1);
  assert.equal(dashboard(data, { from: '2026-10-03', to: '2026-10-03' }).summary.requests, 100);
  assert.equal(dashboard(data, { from: '2026-11-01', to: '2026-11-02' }).trends.length, 0);
});
test('invalid API filters are rejected', () => {
  const data = prepareData([row()]);
  for (const query of [{ service: 'unknown' }, { from: '2026-02-30' }, { from: '2026-10-02', to: '2026-10-01' }]) {
    assert.throws(() => dashboard(data, query), { status: 400 });
  }
});
test('dataset regression: exclusions, totals, coverage and ambiguous record', () => {
  const data = loadData(), result = dashboard(data);
  assert.equal(data.rawCount, 241);
  assert.equal(data.records.length, 239);
  assert.equal(data.services.length, 8);
  assert.equal(result.summary.requests, 44229319);
  assert.equal(result.summary.errors, 167518);
  assert.ok(Math.abs(result.summary.recordedNonnegativeSpendUsd - 16713.25) < 1e-8);
  assert.equal(result.summary.expectedServiceDays, 240);
  assert.equal(result.summary.spendPartial, true);
  for (const [type, count] of Object.entries({ duplicate: 1, conflict: 1, latency: 2, cost: 1, missing: 1 })) {
    assert.equal(result.quality.filter((q) => q.type === type).length, count);
  }
  assert.equal(data.records.filter((r) => r.date === '2026-10-19' && r.service === 'payments-api')[0].requests, 95398);
  assert.equal(data.records.some((r) => r.date === '2026-10-19' && r.service === 'web-gateway'), false);
});
function alertRows({ baselineErrors = 10, recentErrors = 40, recentLatency = 300 } = {}) {
  return Array.from({ length: 14 }, (_, i) => row({ date: `2026-10-${String(i + 1).padStart(2, '0')}`, requests: 2000, errors: i < 7 ? baselineErrors : recentErrors, p95_ms: i < 7 ? 100 : recentLatency }));
}
test('generic alerts compare two calendar windows and identify both signals', () => {
  const [alert] = deterioration(alertRows(), ['example'], '2026-10-01', '2026-10-14');
  assert.deepEqual(alert.signals, ['errors', 'latency']);
  assert.equal(alert.recentFrom, '2026-10-08');
  assert.equal(alert.baselineTo, '2026-10-07');
});
test('alerts require data sufficiency and do not mistake missing days for recent observations', () => {
  const sparse = alertRows().filter((r) => !['2026-10-08', '2026-10-09', '2026-10-10'].includes(r.date));
  assert.equal(deterioration(sparse, ['example'], '2026-10-01', '2026-10-14')[0].evaluated, false);
  assert.equal(deterioration(alertRows(), ['example'], '2026-10-02', '2026-10-14')[0].evaluated, false);
  assert.deepEqual(deterioration(alertRows({ recentErrors: 12, recentLatency: 140 }), ['example'], '2026-10-01', '2026-10-14')[0].signals, []);
});
test('zero error baseline uses absolute increase; missing latency cannot trigger latency alert', () => {
  const rows = alertRows({ baselineErrors: 0 }).map((r) => ({ ...r, p95_ms: null }));
  const [alert] = deterioration(rows, ['example'], '2026-10-01', '2026-10-14');
  assert.deepEqual(alert.signals, ['errors']);
  assert.equal(alert.latencyEvaluated, false);
});
test('actual dataset flags search deterioration without service-specific alert logic', () => {
  const result = dashboard(loadData());
  assert.deepEqual(result.alerts.filter((a) => a.signals.length).map((a) => a.service), ['search']);
  assert.deepEqual(result.alerts.find((a) => a.service === 'search').signals, ['errors', 'latency']);
});
test('low request volume prevents alerts even when relative changes are large', () => {
  const rows = alertRows().map((r) => ({ ...r, requests: 1000 }));
  const [alert] = deterioration(rows, ['example'], '2026-10-01', '2026-10-14');
  assert.equal(alert.evaluated, false);
  assert.deepEqual(alert.signals, []);
});
test('latency absolute threshold is inclusive and error-count floor is enforced', () => {
  const rows = alertRows({ baselineErrors: 0, recentErrors: 10, recentLatency: 200 });
  const [alert] = deterioration(rows, ['example'], '2026-10-01', '2026-10-14');
  assert.deepEqual(alert.signals, ['latency']);
});
test('spend aggregation sums integer cents without decimal drift', () => {
  const result = aggregate([row({ cost_usd: 0.1 }), row({ cost_usd: 0.2 })]);
  assert.equal(result.recordedNonnegativeSpendUsd, 0.3);
  assert.equal(result.costPer1000Requests, 1.5);
  assert.equal(dashboard(loadData()).summary.recordedNonnegativeSpendUsd, 16713.25);
});
test('alert comparisons safely handle growth, zero baselines and missing observations', () => {
  assert.deepEqual(comparison(3, 1), { multiplier: 3, changePct: 200 });
  assert.deepEqual(comparison(0, 0), { multiplier: null, changePct: 0 });
  assert.deepEqual(comparison(2, 0), { multiplier: null, changePct: null });
  assert.deepEqual(comparison(null, 2), { multiplier: null, changePct: null });
  assert.deepEqual(comparison(1, null), { multiplier: null, changePct: null });
});
test('latest latency skips unavailable observations without filling trend gaps', () => {
  const result = dashboard(prepareData([row(), row({ date: '2026-10-02', p95_ms: null })]));
  assert.deepEqual(result.services[0].latestP95, { date: '2026-10-01', value: 100 });
  assert.equal(result.trends[1].p95Ms, null);
  assert.deepEqual(result.services[0].regions, ['region-1']);
  assert.equal(result.summary.coveragePct, 100);
});
