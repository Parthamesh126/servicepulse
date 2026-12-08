import { ui } from './ui.js';
import { useState } from 'react';
import { Activity, ArrowDown, ArrowUp, ArrowUpDown, ArrowUpRight, ChartNoAxesCombined, DollarSign, Download, ListFilter, ShieldCheck, TriangleAlert } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, CartesianGrid, XAxis, YAxis, Tooltip, ReferenceArea, ReferenceLine, BarChart, Bar, Cell, LabelList } from 'recharts';
import { number, decimal, money, pct, dateLabel, compact, changeLabel } from './format.js';
import { serviceBreakdownCsv } from './csv.js';

export function Icon({ type = 'trend' }) {
  const Component = { trend: ChartNoAxesCombined, requests: Activity, warning: TriangleAlert, cost: DollarSign, coverage: ShieldCheck }[type] || Activity;
  return <Component className="size-4 text-brand" strokeWidth={1.8} aria-hidden="true" />;
}

export function Coverage({ summary }) {
  return <div className="coverage-indicator flex flex-wrap items-center gap-2 text-[11px] text-muted"><progress className="h-1.5 w-24 overflow-hidden rounded-full border-0 bg-line [&::-webkit-progress-bar]:bg-line [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-brand [&::-moz-progress-bar]:bg-brand" aria-label="Recorded service-day coverage" value={summary.observedServiceDays} max={summary.expectedServiceDays || 1} /><span>{decimal(summary.coveragePct, 1)}% service-day coverage · {summary.observedServiceDays}/{summary.expectedServiceDays} service-days</span><span className="basis-full text-xs">Observation coverage does not guarantee complete or valid latency and cost data.</span></div>;
}

export function AlertCard({ alert: a, investigate }) {
  return <article className="alert-card mt-3 border-t border-line pt-3">
    <div className="section-heading mb-3 flex flex-wrap items-center justify-between gap-3 [&_p]:mt-1"><div><h3 className={"flex flex-wrap items-center gap-2 text-sm font-semibold"}>{a.service} <span className="badge inline-flex items-center rounded-md bg-brand-soft px-2 py-0.5 text-[11px] font-semibold text-brand warning bg-warning-soft! text-warning!">Investigate</span></h3><p className="muted text-xs leading-relaxed text-muted">{a.regions.join(', ') || 'Region unavailable'}</p></div><button className={ui.button} onClick={() => investigate(a.service)}>Investigate service <ArrowUpRight className="size-4" aria-hidden="true" /></button></div>
    <div className="alert-metrics grid gap-2 sm:grid-cols-3 [&>div]:flex [&>div]:flex-col [&>div]:gap-1 [&>div]:rounded-control [&>div]:border [&>div]:border-line/60 [&>div]:bg-canvas/70 [&>div]:p-3 [&_span]:text-[11px] [&_span]:text-muted [&_strong]:text-lg [&_strong]:font-semibold [&_strong]:tabular-nums [&_small]:inline-block [&_small]:text-xs [&_small]:font-normal [&_small]:text-muted [&_em]:text-[11px] [&_em]:text-warning [&_em]:not-italic">
      <div><span>Weighted error rate</span><strong>{pct(a.recent.errorRatePct)} <small>vs {pct(a.baseline.errorRatePct)}</small></strong><em>{changeLabel(a.comparisons.errors, a.baseline.errorRatePct)}</em></div>
      <div><span>Median daily p95</span><strong>{number(a.recent.medianDailyP95Ms)} ms <small>vs {number(a.baseline.medianDailyP95Ms)} ms</small></strong><em>{changeLabel(a.comparisons.latency, a.baseline.medianDailyP95Ms)}</em></div>
      <div><span>Request volume</span><strong>{number(a.recent.requests)} <small>vs {number(a.baseline.requests)}</small></strong><em>{changeLabel(a.comparisons.requests, a.baseline.requests)}</em></div>
    </div>
    <p className="window-note mt-3 text-[11px] leading-relaxed text-muted"><strong>Recent:</strong> {a.recentFrom}–{a.recentTo} · {a.recent.observedDays}/7 days ({a.recent.latencyObservedDays}/7 latency) <span> | </span><strong>Baseline:</strong> {a.baselineFrom}–{a.baselineTo} · {a.baseline.observedDays}/7 days ({a.baseline.latencyObservedDays}/7 latency)</p>
    <p className="action-note mt-2 text-xs leading-relaxed text-muted"><strong>Next steps:</strong> {a.signals.includes('errors') && 'Inspect error categories and recent service changes. '}{a.signals.includes('latency') && 'Review slow requests and dependency timings. '}Compare request volume before drawing conclusions. No cause or SLO breach is inferred.</p>
  </article>;
}

export function Trend({ title, description, points, field, color, unit, evaluation, latest }) {
  const available = points.some((point) => point[field] != null);
  const evaluated = field === 'p95Ms' ? evaluation?.latencyEvaluated : evaluation?.evaluated;
  const baseline = evaluated ? (field === 'p95Ms' ? evaluation.baseline.medianDailyP95Ms : evaluation.baseline.errorRatePct) : null;
  const format = (value) => value == null ? 'Unavailable' : `${decimal(value, field === 'p95Ms' ? 0 : 3)}${unit}`;
  return <section className="panel min-w-0 rounded-panel border border-line bg-white shadow-xs chart-panel p-4" aria-label={title}>
    <div className="section-heading mb-3 flex flex-wrap items-center justify-between gap-3 [&_p]:mt-1"><div><h3 className={"flex flex-wrap items-center gap-2 text-sm font-semibold"}>{title}</h3><p className="muted text-xs leading-relaxed text-muted">{description}</p></div><div className="latest-metric flex flex-col text-right [&_strong]:text-xl [&_strong]:font-semibold [&_strong]:tracking-tight [&_span]:text-[10px] [&_span]:text-muted"><strong>{format(latest?.value)}</strong><span>{latest ? `Latest observed · ${dateLabel(latest.date)}` : 'No observation'}</span></div></div>
    {available ? <div className="chart mt-2 h-56 w-full"><ResponsiveContainer width="100%" height="100%" minWidth={0}>
      <LineChart data={points} margin={{ top: 12, right: 18, left: 0, bottom: 0 }} accessibilityLayer>
        <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="#e5eae8" />
        <XAxis dataKey="date" tickFormatter={dateLabel} tickLine={false} axisLine={false} minTickGap={35} tick={{ fontSize: 11 }} />
        <YAxis width={58} tickFormatter={(value) => field === 'p95Ms' ? compact(value) : `${number(value)}%`} tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
        <Tooltip labelFormatter={(date) => date} formatter={(value) => [format(value), title]} contentStyle={{ borderRadius: 6, fontSize: 12 }} />
        {evaluated && <ReferenceArea x1={evaluation.recentFrom} x2={evaluation.recentTo} fill="#176b5d" fillOpacity={0.06} />}
        {baseline != null && <ReferenceLine y={baseline} stroke="#677872" strokeDasharray="5 4" ifOverflow="extendDomain" />}
        <Line type="linear" dataKey={field} stroke={color} strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} connectNulls={false} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer></div> : <p className="chart-empty grid h-56 place-items-center text-xs text-muted">No recorded values in this range.</p>}
    <p className="chart-key mt-2 min-h-8 text-[11px] leading-relaxed text-muted">{evaluated ? <><span className="key-shade inline-block h-2.5 w-3 rounded-xs bg-brand-soft" /> Recent 7 days · <span className="key-line inline-block w-4 border-t border-dashed border-muted align-middle" /> Baseline {field === 'p95Ms' ? 'median daily p95' : 'weighted error rate'}: {format(baseline)}</> : 'Baseline unavailable: select at least 14 days with sufficient observations.'}</p>
    <details className="chart-values mt-1 text-xs text-muted [&_.table-scroll]:max-h-56"><summary>View accessible chart data</summary><div className="table-scroll max-w-full overflow-auto"><table className={ui.table}><thead><tr><th scope="col">Date</th><th scope="col">{title}</th></tr></thead><tbody>{points.map((p) => <tr key={p.date}><td>{p.date}</td><td>{format(p[field])}</td></tr>)}</tbody></table></div></details>
  </section>;
}

const comparisonMetrics = {
  errorRatePct: ['Weighted error rate', pct], requests: ['Total requests', number],
  medianDailyP95Ms: ['Median daily p95', (value) => `${number(value)} ms`], costPer1000Requests: ['Cost per 1,000 requests', money],
};
export function ServiceComparison({ services, alerts }) {
  const [metric, setMetric] = useState('errorRatePct');
  const [title, format] = comparisonMetrics[metric];
  const rows = services.filter((s) => s[metric] != null).sort((a, b) => b[metric] - a[metric]);
  const flagged = new Set(alerts.filter((a) => a.signals.length).map((a) => a.service));
  return <section className="panel min-w-0 rounded-panel border border-line bg-white shadow-xs comparison-panel mb-5 p-4" aria-label="Service comparison"><div className="section-heading mb-3 flex flex-wrap items-center justify-between gap-3 [&_p]:mt-1"><div><h2 className={"flex items-center gap-2 text-base font-semibold tracking-tight"}><Icon />Service comparison</h2><p className="muted text-xs leading-relaxed text-muted">Descending by selected metric · amber indicates a flagged service. Values are also in the table below.</p></div><label className={ui.label}>Compare by<select className={ui.field} value={metric} onChange={(e) => setMetric(e.target.value)}>{Object.entries(comparisonMetrics).map(([key, [label]]) => <option key={key} value={key}>{label}</option>)}</select></label></div>
    {rows.length ? <div style={{ height: Math.max(105, rows.length * 29 + 34), width: '100%' }}><ResponsiveContainer width="100%" height="100%" minWidth={0}><BarChart data={rows} layout="vertical" margin={{ left: 0, right: 82, top: 0, bottom: 0 }} accessibilityLayer>
      <CartesianGrid horizontal={false} stroke="#e5eae8" strokeDasharray="3 5" /><XAxis type="number" tickFormatter={metric === 'requests' ? compact : (v) => metric === 'errorRatePct' ? `${number(v)}%` : metric === 'costPer1000Requests' ? money(v) : number(v)} axisLine={false} tickLine={false} tick={{ fontSize: 11 }} /><YAxis type="category" dataKey="service" width={116} tickLine={false} axisLine={false} tick={{ fontSize: 11 }} /><Tooltip formatter={(value) => [format(value), title]} cursor={{ fill: '#f0f5f3' }} /><Bar dataKey={metric} maxBarSize={13} radius={[0, 3, 3, 0]} isAnimationActive={false}>{rows.map((r) => <Cell key={r.service} fill={flagged.has(r.service) ? '#ad651c' : '#28796e'} />)}<LabelList dataKey={metric} position="right" offset={8} formatter={metric === 'requests' ? compact : format} fill="#203d36" fontSize={11} /></Bar>
    </BarChart></ResponsiveContainer></div> : <p>No available values for this metric.</p>}
    {rows.length < services.length && <p className="muted text-xs leading-relaxed text-muted">{services.length - rows.length} services omitted because this metric is unavailable.</p>}
  </section>;
}

export function evaluationStatus(alert) {
  if (alert?.signals.length) return 'Flagged';
  if (!alert?.evaluated) return 'Insufficient data';
  if (!alert?.latencyEvaluated) return 'Insufficient latency data';
  return 'No deterioration signal';
}
const columns = [['service', 'Service'], ['requests', 'Requests'], ['errors', 'Errors'], ['errorRatePct', 'Error rate'], ['medianDailyP95Ms', 'Median daily p95'], ['costPer1000Requests', 'Cost / 1k req.'], ['coveragePct', 'Coverage']];
export function ServiceTable({ services, alerts, search, investigate }) {
  const [sort, setSort] = useState({ key: 'priority', direction: 'desc' });
  const alertMap = new Map(alerts.map((a) => [a.service, a]));
  const rows = services.filter((s) => s.service.includes(search.toLowerCase().trim())).sort((a, b) => {
    if (sort.key === 'priority') return Number(!!alertMap.get(b.service)?.signals.length) - Number(!!alertMap.get(a.service)?.signals.length) || b.errors - a.errors;
    const left = a[sort.key], right = b[sort.key];
    if (left == null || right == null) return left == null ? (right == null ? 0 : 1) : -1;
    return (sort.direction === 'asc' ? 1 : -1) * (typeof left === 'string' ? left.localeCompare(right) : left - right);
  });
  const download = () => {
    const blob = new Blob(['\uFEFF', serviceBreakdownCsv(rows)], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = 'servicepulse-breakdown.csv'; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return <><div className="table-order flex flex-wrap items-center justify-between gap-2 px-4 pb-2 text-[11px] text-muted"><span>{sort.key === 'priority' ? 'Flagged services first, then error count' : `Sorted by ${columns.find(([key]) => key === sort.key)?.[1]} · ${sort.direction === 'asc' ? 'ascending' : 'descending'}`}</span><button className={ui.button} disabled={!rows.length} onClick={download}><Download className="size-3.5" aria-hidden="true" />Download CSV</button>{sort.key !== 'priority' && <button className="text-button inline-flex min-h-9 items-center justify-center gap-1.5 rounded-control px-2 py-1 text-xs font-semibold text-brand hover:bg-brand-soft" onClick={() => setSort({ key: 'priority', direction: 'desc' })}><ListFilter className="size-3.5" aria-hidden="true" />Restore priority order</button>}</div><div className="table-scroll max-w-full overflow-auto"><table className={ui.table}><caption className="sr-only">Selected service metrics. Activate column headers to sort. Missing values sort last.</caption><thead><tr>{columns.map(([key, label]) => <th scope="col" key={key} className={sort.key === key ? 'bg-brand-soft [&_button]:text-brand [&_button]:font-bold shadow-[inset_0_-2px_0_var(--color-brand)]' : ''} aria-sort={sort.key === key ? (sort.direction === 'asc' ? 'ascending' : 'descending') : 'none'}><button className="sort-button inline-flex items-center justify-end gap-1 rounded px-0.5 py-1 text-[11px] font-semibold text-muted hover:text-brand" onClick={() => setSort({ key, direction: sort.key === key && sort.direction === 'desc' ? 'asc' : 'desc' })}>{label} {sort.key === key ? (sort.direction === 'asc' ? <ArrowUp className="size-3.5" aria-hidden="true" /> : <ArrowDown className="size-3.5" aria-hidden="true" />) : <ArrowUpDown className="size-3.5" aria-hidden="true" />}</button></th>)}</tr></thead><tbody>{rows.map((s) => <tr key={s.service}><th scope="row"><button className="service-link rounded py-1 text-xs font-semibold text-brand underline-offset-4 hover:underline" onClick={() => investigate(s.service)}>{s.service}</button><span className={`table-status mt-1 block text-[10px] font-medium ${alertMap.get(s.service)?.signals.length ? 'flagged text-warning' : 'text-muted'}`}>{evaluationStatus(alertMap.get(s.service))}</span></th><td>{number(s.requests)}</td><td>{number(s.errors)}</td><td>{pct(s.errorRatePct)}</td><td>{s.medianDailyP95Ms == null ? 'Unavailable' : `${number(s.medianDailyP95Ms)} ms`}</td><td>{money(s.costPer1000Requests)}</td><td><strong>{s.observedDays}/{s.expectedDays} days</strong><small>Latency {s.latencyObservedDays}/{s.expectedDays} · Cost {s.costObservedDays}/{s.expectedDays}</small></td></tr>)}</tbody></table></div>{!rows.length && <p className="search-empty px-4 py-6 text-sm text-muted">No services match “{search}”. Clear the table search or broaden the global service filter.</p>}</>;
}
