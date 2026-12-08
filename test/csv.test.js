import test from 'node:test';
import assert from 'node:assert/strict';
import { csvCell, serviceBreakdownCsv } from '../src/csv.js';
import { loadData } from '../server/data.js';
import { dashboard } from '../server/metrics.js';

test('CSV quotes separators, quotes, line breaks and neutralizes formulas', () => {
  assert.equal(csvCell('api,"east"'), '"api,""east"""');
  assert.equal(csvCell('line\nbreak'), '"line\nbreak"');
  assert.equal(csvCell('=1+1'), '"\'=1+1"');
  assert.equal(csvCell(' @SUM(A1)'), '"\' @SUM(A1)"');
});

test('CSV contains only selected rows and displayed precision and coverage', () => {
  const rows = dashboard(loadData(), { service: 'search' }).services;
  const csv = serviceBreakdownCsv(rows);
  assert.equal(csv.split('\r\n').length, 2);
  assert.ok(csv.includes('"search","6,930,654","79,002","1.140%","259.5 ms","$0.50","30/30 days","30/30","29/30"'));
  assert.ok(!csv.includes('auth-api'));
});

test('CSV marks missing latency unavailable and supports empty export data', () => {
  const rows = dashboard(loadData(), { service: 'media-resize', from: '2026-10-05', to: '2026-10-05' }).services;
  assert.ok(serviceBreakdownCsv(rows).includes('"Unavailable"'));
  assert.equal(serviceBreakdownCsv([]).split('\r\n').length, 1);
});
