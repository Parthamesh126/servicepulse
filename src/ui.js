// Shared utility recipes for native controls; no component library required.
export const ui = {
  button: 'inline-flex min-h-9 items-center justify-center gap-2 rounded-control border border-line bg-white px-3 py-2 text-xs font-semibold text-brand hover:border-brand/40 hover:bg-brand-soft disabled:cursor-not-allowed disabled:opacity-50',
  field: 'min-h-10 w-full min-w-0 rounded-control border border-line bg-white px-3 py-2 text-sm text-ink shadow-xs hover:border-brand/40 sm:w-auto',
  label: 'flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted',
  table: 'w-full border-collapse whitespace-nowrap text-right text-xs tabular-nums [&_th]:px-4 [&_th]:py-3 [&_td]:px-4 [&_td]:py-3 [&_td]:border-b [&_td]:border-line/70 [&_th]:border-b [&_th]:border-line/70 [&_th:first-child]:text-left [&_td:first-child]:text-left [&_thead]:bg-canvas [&_thead]:text-muted [&_tbody_tr:hover]:bg-brand-soft/40 [&_td_small]:mt-1 [&_td_small]:block [&_td_small]:text-[10px] [&_td_small]:text-muted [&_td_strong]:font-medium',
};
