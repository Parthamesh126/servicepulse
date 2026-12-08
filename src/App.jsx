import { Activity, CalendarDays, Filter, RefreshCw, Search } from 'lucide-react';
import { ui } from './ui.js';
import { useEffect, useState } from 'react';
import { AlertCard, Coverage, Icon, ServiceComparison, ServiceTable, Trend } from './DashboardPanels.jsx';
import { number, money, pct, dateLabel } from './format.js';

async function getJson(url, signal) {
  const response = await fetch(url, { signal });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'Unable to load dashboard.');
  return body;
}

export default function App() {
  const [meta, setMeta] = useState(null), [data, setData] = useState(null);
  const [filters, setFilters] = useState(null), [search, setSearch] = useState('');
  const [chartService, setChartService] = useState('');
  const [error, setError] = useState(''), [loading, setLoading] = useState(true), [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setError('');
    getJson('/api/meta', controller.signal).then((value) => {
      if (controller.signal.aborted) return;
      setMeta(value); setFilters((current) => current || { service: '', from: value.from, to: value.to });
    }).catch((e) => { if (!controller.signal.aborted && e.name !== 'AbortError') { setError(e.message); setLoading(false); } });
    return () => controller.abort();
  }, [retry]);
  useEffect(() => {
    if (!filters) return;
    if (!filters.from || !filters.to) { setError('Choose both a start and end date.'); setLoading(false); return; }
    const controller = new AbortController();
    setLoading(true); setError('');
    getJson(`/api/dashboard?${new URLSearchParams(filters)}`, controller.signal).then((value) => {
      if (controller.signal.aborted) return;
      setData(value); setChartService(value.highlightService || ''); setLoading(false);
    }).catch((e) => { if (!controller.signal.aborted && e.name !== 'AbortError') { setError(e.message); setLoading(false); } });
    return () => controller.abort();
  }, [filters, retry]);
  const update = (key, value) => setFilters((current) => ({ ...current, [key]: value }));
  const reset = () => { setSearch(''); setFilters({ service: '', from: meta.from, to: meta.to }); };
  const investigate = (service) => { setSearch(''); update('service', service); };
  const presetFrom = (days) => days ? [meta.from, new Date(Date.parse(meta.to) - (days - 1) * 86400000).toISOString().slice(0, 10)].sort().at(-1) : meta.from;
  const preset = (days) => setFilters((current) => ({ ...current, from: presetFrom(days), to: meta.to }));
  const alerts = data?.alerts.filter((a) => a.signals.length) || [];
  const assessmentAvailable = data?.alerts.some((a) => a.evaluated);
  const contributor = data?.largestErrorContributor;
  const highlighted = data?.services.find((s) => s.service === chartService);
  const evaluation = data?.alerts.find((a) => a.service === chartService);
  const points = [];
  if (data && data.effectiveRange.from <= data.effectiveRange.to) {
    const recorded = new Map(data.trends.filter((r) => r.service === chartService).map((r) => [r.date, r]));
    for (let time = Date.parse(data.effectiveRange.from); time <= Date.parse(data.effectiveRange.to); time += 86400000) {
      const date = new Date(time).toISOString().slice(0, 10);
      points.push(recorded.get(date) || { date, errorRatePct: null, p95Ms: null });
    }
  }
  return <div className="app-shell min-h-screen">
    <header className="topbar border-b border-line bg-white"><div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6"><a className="brand flex items-center gap-2.5 text-xl font-bold tracking-tight text-ink no-underline" href="/" aria-label="ServicePulse home"><span className="brand-icon flex size-8 items-center justify-center rounded-lg bg-brand text-white" aria-hidden="true"><Activity className="size-5" aria-hidden="true" /></span>ServicePulse</a><span className="topbar-label hidden text-[10px] font-semibold tracking-[0.18em] text-muted sm:block">OPERATIONS WORKSPACE</span></div></header>
    <main className={"mx-auto max-w-7xl px-4 py-6 sm:px-6"}>
      <div className="page-heading mb-5 flex items-center justify-between gap-4"><div><p className="eyebrow mb-1 text-[10px] font-bold tracking-[0.18em] text-brand">YOUR MORNING BRIEF</p><h1 className={"mb-2 text-2xl font-semibold tracking-tight sm:text-3xl"}>Operations dashboard</h1><p className="muted text-xs leading-relaxed text-muted">Understand usage. Spot deterioration. Know where to look next.</p></div>
        {meta && <div className="dataset-stamp relative hidden flex-col gap-0.5 rounded-control border border-line bg-white px-4 py-2 text-[11px] text-muted md:flex [&_strong]:font-semibold [&_strong]:text-ink"><span className="status-dot absolute -left-1 top-4 size-2 rounded-full bg-brand" />Dataset snapshot<strong>Latest: {dateLabel(meta.to)}, {meta.to.slice(0, 4)}</strong><span>{meta.services.length} services · daily observations</span></div>}</div>
      {meta && filters && <section className="filters mb-5 grid grid-cols-2 items-end gap-3 p-4 sm:flex sm:flex-wrap sm:gap-x-4 [&>label:first-child]:col-span-2 [&>label:first-child]:sm:min-w-48 panel min-w-0 rounded-panel border border-line bg-white shadow-xs" aria-label="Dashboard filters">
        <label className={ui.label}><span className="flex items-center gap-1.5"><Filter className="size-3.5" aria-hidden="true" />Global service</span><select className={ui.field} value={filters.service} onChange={(e) => update('service', e.target.value)}><option value="">All services</option>{meta.services.map((s) => <option key={s}>{s}</option>)}</select></label>
        <label className={ui.label}><span className="flex items-center gap-1.5"><CalendarDays className="size-3.5" aria-hidden="true" />From</span><input className={ui.field} type="date" min={meta.from} max={meta.to} value={filters.from} onChange={(e) => update('from', e.target.value)} /></label>
        <label className={ui.label}><span className="flex items-center gap-1.5"><CalendarDays className="size-3.5" aria-hidden="true" />To</span><input className={ui.field} type="date" min={meta.from} max={meta.to} value={filters.to} onChange={(e) => update('to', e.target.value)} /></label>
        <button className="text-button inline-flex min-h-9 items-center justify-center gap-1.5 rounded-control px-2 py-1 text-xs font-semibold text-brand hover:bg-brand-soft" onClick={reset}><RefreshCw className="size-3.5" aria-hidden="true" />Reset filters</button><span className="filter-note col-span-2 text-[11px] text-muted sm:ml-auto sm:self-center">Global filters - all dashboard metrics</span>
        <div className="date-presets col-span-2 flex w-full flex-wrap items-center gap-2 border-t border-line pt-3 [&_button]:min-h-8 [&_button]:px-2.5 [&_button]:py-1.5 [&_button[aria-pressed=true]]:border-brand/40 [&_button[aria-pressed=true]]:bg-brand-soft [&_span]:text-[11px] [&_span]:text-muted [&_span]:sm:ml-auto" aria-label="Quick date presets">{[[7, 'Last 7 Days'], [14, 'Last 14 Days'], [null, 'Full Dataset']].map(([days, label]) => <button className={ui.button} key={label} aria-pressed={filters.from === presetFrom(days) && filters.to === meta.to} onClick={() => preset(days)}>{label}</button>)}<span>Anchored to {meta.to}</span></div>
      </section>}
      {error ? <section className="panel min-w-0 rounded-panel border border-line bg-white shadow-xs state my-5 space-y-3 p-8 text-center [&_h2]:justify-center [&_p]:text-muted" role="alert"><h2 className={"flex items-center gap-2 text-base font-semibold tracking-tight"}>Unable to load dashboard</h2><p>{error}</p><button className={ui.button} onClick={() => setRetry((n) => n + 1)}><RefreshCw className="size-3.5" aria-hidden="true" />Try again</button>{meta && <button className="text-button inline-flex min-h-9 items-center justify-center gap-1.5 rounded-control px-2 py-1 text-xs font-semibold text-brand hover:bg-brand-soft" onClick={reset}><RefreshCw className="size-3.5" aria-hidden="true" />Reset filters</button>}</section>
        : loading ? <section className="panel min-w-0 rounded-panel border border-line bg-white shadow-xs state my-5 space-y-3 p-8 text-center [&_h2]:justify-center [&_p]:text-muted" role="status"><h2 className={"flex items-center gap-2 text-base font-semibold tracking-tight"}>Loading operations data…</h2><p>Preparing metrics and checking coverage.</p><div className="mt-4 grid gap-3 sm:grid-cols-3" aria-hidden="true">{[0, 1, 2].map((key) => <div key={key} className="space-y-3 rounded-panel bg-canvas p-4"><div className="h-3 w-1/2 rounded bg-line" /><div className="h-7 w-3/4 rounded bg-line" /><div className="h-2 w-full rounded bg-line" /></div>)}</div></section>
        : data && !data.trends.length ? <section className="panel min-w-0 rounded-panel border border-line bg-white shadow-xs state my-5 space-y-3 p-8 text-center [&_h2]:justify-center [&_p]:text-muted"><h2 className={"flex items-center gap-2 text-base font-semibold tracking-tight"}>No observations in this range</h2><p>Choose a date range within the available dataset.</p><button className={ui.button} onClick={reset}><RefreshCw className="size-3.5" aria-hidden="true" />Reset filters</button></section>
        : data && <>
          <div className="section-heading mb-3 flex flex-wrap items-center justify-between gap-3 [&_p]:mt-1"><h2 className={"flex items-center gap-2 text-base font-semibold tracking-tight"}><Icon type="requests" />At a glance</h2><span className="muted text-xs leading-relaxed text-muted">{dateLabel(data.effectiveRange.from)} – {dateLabel(data.effectiveRange.to)} · {data.filters.service || 'All services'}</span></div>
          <section className="kpi-grid grid grid-cols-1 gap-3 md:grid-cols-3" aria-label="Key performance indicators">
            <article className="panel min-w-0 rounded-panel border border-line bg-white shadow-xs kpi relative flex flex-col gap-2 overflow-hidden p-4 before:absolute before:inset-x-0 before:top-0 before:h-0.5 before:bg-brand/60 [&>p]:flex [&>p]:flex-wrap [&>p]:items-center [&>p]:gap-2 [&>p]:text-xs [&>p]:font-medium [&>p]:text-muted [&>strong]:text-3xl [&>strong]:font-semibold [&>strong]:tracking-tight [&>strong]:tabular-nums [&>span]:text-[11px] [&>span]:text-muted"><p><Icon type="requests" />Total requests</p><strong>{number(data.summary.requests)}</strong><span>{data.summary.observedServiceDays}/{data.summary.expectedServiceDays} service-days recorded{data.summary.observedServiceDays < data.summary.expectedServiceDays ? ' · partial coverage' : ''}</span></article>
            <article className="panel min-w-0 rounded-panel border border-line bg-white shadow-xs kpi relative flex flex-col gap-2 overflow-hidden p-4 before:absolute before:inset-x-0 before:top-0 before:h-0.5 before:bg-brand/60 [&>p]:flex [&>p]:flex-wrap [&>p]:items-center [&>p]:gap-2 [&>p]:text-xs [&>p]:font-medium [&>p]:text-muted [&>strong]:text-3xl [&>strong]:font-semibold [&>strong]:tracking-tight [&>strong]:tabular-nums [&>span]:text-[11px] [&>span]:text-muted"><p><Icon type="warning" />Weighted error rate</p><strong>{pct(data.summary.errorRatePct)}</strong><span>{number(data.summary.errors)} errors across recorded requests</span></article>
            <article className="panel min-w-0 rounded-panel border border-line bg-white shadow-xs kpi relative flex flex-col gap-2 overflow-hidden p-4 before:absolute before:inset-x-0 before:top-0 before:h-0.5 before:bg-brand/60 [&>p]:flex [&>p]:flex-wrap [&>p]:items-center [&>p]:gap-2 [&>p]:text-xs [&>p]:font-medium [&>p]:text-muted [&>strong]:text-3xl [&>strong]:font-semibold [&>strong]:tracking-tight [&>strong]:tabular-nums [&>span]:text-[11px] [&>span]:text-muted"><p><Icon type="cost" />Recorded nonnegative spend {data.summary.spendPartial && <span className="badge inline-flex items-center rounded-md bg-brand-soft px-2 py-0.5 text-[10px] font-semibold text-brand warning bg-warning-soft! text-warning!">Partial</span>}</p><strong>{money(data.summary.recordedNonnegativeSpendUsd)}</strong><span>{data.summary.spendPartial ? 'Excluded cost, missing data or unresolved attribution' : 'All selected service-days have eligible cost'}</span></article>
          </section>
          <div className="overview-coverage my-3 flex justify-start sm:justify-end"><Coverage summary={data.summary} /></div>
          <section className="attention mb-5 border-l-[3px] border-l-warning/70 p-4 panel min-w-0 rounded-panel border border-line bg-white shadow-xs" aria-labelledby="attention-title"><div className="section-heading mb-3 flex flex-wrap items-center justify-between gap-3 [&_p]:mt-1"><h2 className={"flex items-center gap-2 text-base font-semibold tracking-tight"} id="attention-title"><Icon type="warning" />{assessmentAvailable ? 'Needs attention' : 'Deterioration assessment unavailable'}</h2>{assessmentAvailable && <span className="badge inline-flex items-center rounded-md bg-brand-soft px-2 py-0.5 text-[11px] font-semibold text-brand warning bg-warning-soft! text-warning!">{alerts.length} {alerts.length === 1 ? 'service' : 'services'} flagged</span>}</div>
            {!assessmentAvailable ? <div className="space-y-3"><p className="text-sm text-muted">This selection does not contain enough history or observations to assess deterioration. Each service needs two 7-day calendar windows, with at least 5 recorded days and 10,000 requests in each. This does not mean deterioration is absent.</p><button className={ui.button} onClick={() => preset(14)}><CalendarDays className="size-4" aria-hidden="true" />Select Last 14 Days</button></div> : alerts.length ? alerts.map((a) => <AlertCard key={a.service} alert={a} investigate={investigate} />)
              : <p>No deterioration flags in evaluated windows. {data.alerts.filter((a) => !a.evaluated).length} services have insufficient error data; {data.alerts.filter((a) => !a.latencyEvaluated).length} have insufficient latency data. Select at least 14 days; each window needs 5 observations and 10,000 requests.</p>}
            {contributor && data.services.length > 1 && <p className="mt-3 text-xs text-muted"><strong>Recorded error contribution:</strong> {contributor.service} accounts for {pct(contributor.sharePct)} of selected errors ({number(contributor.errors)}). This is a volume ranking, not a deterioration signal.</p>}
            {data.quality.length > 0 && <p className="quality-callout mt-3 border-t border-line pt-3 text-xs text-muted"><strong>{data.quality.length} data quality findings</strong> affect this selection. Review exclusions and coverage below.</p>}
            <details><summary>How deterioration is evaluated</summary><p>Recent 7 calendar days vs preceding 7, ending at the selected dataset date. Both windows must fit the selection, each with ≥5 recorded days and ≥10,000 requests. Error rate: ≥1.5× baseline and ≥0.2 percentage-point increase, with ≥100 recent errors. A zero baseline uses the absolute increase. Latency: ≥1.5× and ≥100 ms increase in median daily p95, with ≥5 latency readings in each window. These are review heuristics, not SLO breaches.</p></details>
          </section>
          <div className="section-heading mb-3 flex flex-wrap items-center justify-between gap-3 [&_p]:mt-1 trends-heading items-end! [&>label]:w-full [&>label]:sm:w-auto"><div><h2 className={"flex items-center gap-2 text-base font-semibold tracking-tight"}><Icon />Service trends</h2><p className="muted text-xs leading-relaxed text-muted">One service at a time for a clear view. Missing observations remain gaps.</p></div><label className={ui.label}>Chart focus<select className={ui.field} value={chartService} onChange={(e) => setChartService(e.target.value)}>{data.services.map((s) => <option key={s.service}>{s.service}</option>)}</select></label></div>
          <div className="charts-grid mb-5 grid gap-3 lg:grid-cols-2"><Trend title="Daily error rate" description={`${chartService} · errors / requests`} points={points} field="errorRatePct" color="#ad651c" unit="%" evaluation={evaluation} latest={highlighted?.latestErrorRate} /><Trend title="Daily p95 latency" description={`${chartService} · recorded daily percentile`} points={points} field="p95Ms" color="#176b5d" unit=" ms" evaluation={evaluation} latest={highlighted?.latestP95} /></div>
          <ServiceComparison services={data.services} alerts={data.alerts} />
          <section className="panel min-w-0 rounded-panel border border-line bg-white shadow-xs breakdown mb-5 overflow-hidden pt-4 [&>.section-heading]:px-4"><div className="section-heading mb-3 flex flex-wrap items-center justify-between gap-3 [&_p]:mt-1"><div><h2 className={"flex items-center gap-2 text-base font-semibold tracking-tight"}><Icon type="requests" />Service breakdown</h2><p className="muted text-xs leading-relaxed text-muted">Compare recorded usage and coverage in the selected period.</p></div><label className={ui.label}><span className="flex items-center gap-1.5"><Search className="size-3.5" aria-hidden="true" />Table-only search</span><input className={ui.field} type="search" placeholder="Search services…" value={search} onChange={(e) => setSearch(e.target.value)} /></label></div>
            <ServiceTable services={data.services} alerts={data.alerts} search={search} investigate={investigate} />
            <p className="table-note px-4 py-3 text-[11px] leading-relaxed text-muted">Unit cost uses requests only from rows with nonnegative cost. Median daily p95 excludes missing latency. Search filters this table only.</p>
          </section>
          <section className="panel min-w-0 rounded-panel border border-line bg-white shadow-xs quality p-4"><div className="section-heading mb-3 flex flex-wrap items-center justify-between gap-3 [&_p]:mt-1"><div><h2 className={"flex items-center gap-2 text-base font-semibold tracking-tight"}><Icon type="coverage" />Data quality & coverage</h2><p className="muted text-xs leading-relaxed text-muted">Original source preserved. Exclusions are explicit and traceable.</p></div><Coverage summary={data.summary} /></div>
            <p className="policy-note rounded-control bg-canvas px-3 py-2 text-xs leading-relaxed text-muted">Conflict policy: retain a uniquely canonical service spelling and quarantine its conflicting aliases. The ambiguous record is never reassigned to a different service. Missing service-days and latency remain unavailable.</p>
            <div className="quality-counts my-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 [&>div]:flex [&>div]:items-baseline [&>div]:gap-2 [&_strong]:text-2xl [&_strong]:font-semibold [&_span]:text-[11px] [&_span]:text-muted">{[['duplicate', 'Duplicate removed'], ['conflict', 'Record quarantined'], ['latency', 'Missing latency'], ['cost', 'Negative cost'], ['missing', 'Missing service-day']].map(([type, label]) => <div key={type}><strong>{data.quality.filter((q) => q.type === type).length}</strong><span>{label}</span></div>)}</div>
            <details><summary>Inspect findings and source rows ({data.quality.length})</summary>{data.quality.length ? <ul className="findings mt-2 divide-y divide-line [&_li]:py-3 [&_p]:mt-1 [&_p]:text-xs [&_p]:text-muted">{data.quality.map((q, i) => <li key={i}><strong>{q.service} · {q.date}</strong>{q.sourceRow && <span className="muted text-xs leading-relaxed text-muted"> · source row {q.sourceRow}</span>}<p><span className="badge inline-flex items-center rounded-md bg-brand-soft px-2 py-0.5 text-[10px] font-semibold text-brand">{q.type}</span> <strong>Handling:</strong> {q.message}</p></li>)}</ul> : <p>No quality findings in this selection.</p>}</details>
          </section>
        </>}
      <footer className={"mt-5 flex flex-col justify-between gap-2 py-3 text-[11px] text-muted sm:flex-row"}>ServicePulse <span>Daily observations · No inferred records · Review signals, not SLO verdicts</span></footer>
    </main>
  </div>;
}
