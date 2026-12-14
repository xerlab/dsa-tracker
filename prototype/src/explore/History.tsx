import { useMemo, useState } from 'react';
import { Icon, spokenDuration } from '../design-system';
import { history, type HistDay, type HistItem } from '../data/history';
import h from './history.module.css';

/* ------------------------------------------------------------------ */
/* Activity & history — the upper part of the tray                      */
/*  One box style everywhere: 14 px squares, Mawaqeet ramp.             */
/*  · Year: weeks as columns, days as rows (no weekday labels)          */
/*  · Month / Week: the same boxes, plus a spider chart of topics       */
/*  Click any box to see what you practised that day.                   */
/* ------------------------------------------------------------------ */

type View = 'week' | 'month' | 'year';
type Metric = 'solved' | 'time';
export type RadarMode = 'solved' | 'time' | 'compare';

export const radarOptions: { value: RadarMode; label: string; note: string }[] = [
  { value: 'solved', label: 'A · Solved by topic', note: 'How many problems you accepted in each topic this period. It shows which skills you practised most.' },
  { value: 'time', label: 'B · Time by topic', note: 'Where your minutes went. A topic with lots of time but few solves is a sign you’re struggling with it.' },
  { value: 'compare', label: 'C · vs previous', note: 'Solved by topic, with the previous month or week as a dashed outline behind it. Shows how your focus shifted.' },
];

/* ------------------------------------------------------------------ */
/* Day info beside the grid — shows the hovered day (else the selected / today) */
/* ------------------------------------------------------------------ */
export type InfoStyle = 'stack' | 'tiles' | 'list' | 'timeline';
export const infoOptions: { value: InfoStyle; label: string; note: string }[] = [
  { value: 'stack', label: 'A · Stat list', note: 'The date, then label–value rows: solved, time, average per problem, with help, deferred. Calm and easy to scan; it reads like a receipt.' },
  { value: 'tiles', label: 'B · Tiles', note: 'The date, then a 2×2 grid of big numbers (Solved, Time, Avg, Deferred). The most glanceable; small labels under each number.' },
  { value: 'list', label: 'C · Problem list', note: 'The date and a one-line total, then the day’s problems with ✓ / video / bookmark icons and minutes. Shows what, not just how much.' },
  { value: 'timeline', label: 'D · Time bar', note: 'The date and totals, then one bar split per problem (width = minutes, colour = outcome). You see at a glance where the day’s time went.' },
];

export interface TodayLive { accepted: number; attempted: number; minutes: number; items: HistItem[] }

const CELL = 14;
const GAP = 2;
const TODAY = new Date(2026, 11, 7); // prototype "today"
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DOW = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const dowIdx = (d: Date) => (d.getDay() + 1) % 7; // Saturday-first week (Cairo)

/** Spider-chart axes: the sheet's most common topic families (first tag). */
const AXES: { key: string; label: string }[] = [
  { key: 'adhoc', label: 'Ad hoc' },
  { key: 'math', label: 'Math' },
  { key: 'greedy', label: 'Greedy' },
  { key: 'implementation', label: 'Impl.' },
  { key: 'brute force', label: 'Brute force' },
  { key: 'dp', label: 'DP' },
  { key: 'graph', label: 'Graph' },
  { key: 'geometry', label: 'Geometry' },
];

export interface DayStat { date: Date; key: string; solved: number; helped: number; deferred: number; minutes: number; items: HistItem[]; future: boolean; today: boolean }

function statsFor(map: Map<string, HistDay>, live: TodayLive, d: Date): DayStat {
  const key = iso(d);
  const today = key === iso(TODAY);
  const items = today ? live.items : map.get(key)?.i ?? [];
  return {
    date: d, key, today, future: d > TODAY, items,
    solved: items.filter((i) => i.o === 'accepted').length,
    helped: items.filter((i) => i.o === 'helped').length,
    deferred: items.filter((i) => i.o === 'deferred').length,
    minutes: today ? live.minutes : items.reduce((a, i) => a + i.m, 0),
  };
}

function level(s: DayStat, metric: Metric): 0 | 1 | 2 | 3 | 4 {
  if (metric === 'solved') {
    const n = s.solved + s.helped;
    return n === 0 ? (s.minutes > 0 ? 1 : 0) : n === 1 ? 2 : n === 2 ? 3 : 4;
  }
  const m = s.minutes;
  return m === 0 ? 0 : m <= 30 ? 1 : m <= 60 ? 2 : m <= 120 ? 3 : 4;
}

function hm(min: number) {
  const hh = Math.floor(min / 60), m = min % 60;
  return hh ? (m ? `${hh} h ${m} min` : `${hh} h`) : `${m} min`;
}
const dayLabel = (d: Date) => `${DOW[dowIdx(d)]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
function tip(s: DayStat) {
  if (s.future) return dayLabel(s.date);
  const solved = s.solved + s.helped;
  if (!s.minutes && !solved) return `${dayLabel(s.date)} · no practice`;
  return `${dayLabel(s.date)} · ${solved} accepted${s.helped ? ` (${s.helped} with help)` : ''}${s.deferred ? ` · ${s.deferred} deferred` : ''} · ${hm(s.minutes)}`;
}

function rangeFor(view: View, offset: number) {
  if (view === 'year') {
    // Half-year pages: offset 0 = the half containing today, 1 = the half before, …
    const curHalf = TODAY.getMonth() < 6 ? 0 : 1;
    const idx = TODAY.getFullYear() * 2 + curHalf - offset;
    const y = Math.floor(idx / 2), half = idx % 2;
    const start = new Date(y, half * 6, 1);
    const end = new Date(y, half * 6 + 6, 0);
    return { start, end, label: `${MONTHS[start.getMonth()]} – ${MONTHS[end.getMonth()]} ${y}` };
  }
  if (view === 'month') {
    const m = new Date(TODAY.getFullYear(), TODAY.getMonth() - offset, 1);
    return { start: m, end: new Date(m.getFullYear(), m.getMonth() + 1, 0), label: `${MONTHS_LONG[m.getMonth()]} ${m.getFullYear()}` };
  }
  const start = addDays(TODAY, -dowIdx(TODAY) - offset * 7);
  const end = addDays(start, 6);
  return { start, end, label: offset === 0 ? 'This week' : offset === 1 ? 'Last week' : `${start.getDate()} ${MONTHS[start.getMonth()]} – ${end.getDate()} ${MONTHS[end.getMonth()]}` };
}

function collect(map: Map<string, HistDay>, live: TodayLive, r: { start: Date; end: Date }) {
  const out: DayStat[] = [];
  for (let d = r.start; d <= r.end; d = addDays(d, 1)) out.push(statsFor(map, live, d));
  return out;
}

/* ------------------------------------------------------------------ */

export function HistoryPanel({ live, info = 'stack' as InfoStyle }: { live: TodayLive; radar?: RadarMode; info?: InfoStyle }) {
  const map = useMemo(() => new Map(history.map((d) => [d.d, d])), []);
  // Year view only (half-year pages): Week and Month views were removed in review
  const view: View = 'year';
  const [metric, setMetric] = useState<Metric>('solved');
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<string>(iso(TODAY));
  const [hovered, setHovered] = useState<string | null>(null);

  const range = useMemo(() => rangeFor(view, offset), [view, offset]);
  const days = useMemo(() => collect(map, live, range), [map, live, range]);

  const past = days.filter((d) => !d.future);
  const sum = {
    solved: past.reduce((a, d) => a + d.solved + d.helped, 0),
    minutes: past.reduce((a, d) => a + d.minutes, 0),
    active: past.filter((d) => d.minutes > 0).length,
  };
  const canBack = offset < 1;

  return (
    <div className={h.panel}>
      <div className={h.head}>
        <span className={h.rangeLabel}>{range.label}</span>
        <span className={h.grow} />
        <span className={h.metric} role="radiogroup" aria-label="Colour by">
          <button type="button" role="radio" aria-checked={metric === 'solved'} onClick={() => setMetric('solved')} title="Colour boxes by problems accepted">Solved</button>
          <button type="button" role="radio" aria-checked={metric === 'time'} onClick={() => setMetric('time')} title="Colour boxes by practice time">Time</button>
        </span>
        <span className={h.pager}>
          <button type="button" className={h.outBtn} disabled={!canBack} onClick={() => setOffset((o) => o + 1)} aria-label="Earlier" title="Earlier"><Icon name="chevronLeft" size={14} /></button>
          <button type="button" className={h.outBtn} disabled={offset === 0} onClick={() => setOffset((o) => o - 1)} aria-label="Later" title="Later"><Icon name="chevronRight" size={14} /></button>
        </span>
      </div>

      <div className={h.gridBlock}>
        <div className={h.gridWithInfo}>
          <Boxes days={days} metric={metric} selected={selected} onSelect={setSelected} onHover={setHovered} months />
          <DayInfo s={(() => { const k = hovered ?? selected; const [a, b, c] = k.split('-').map(Number); return statsFor(map, live, new Date(a, b - 1, c)); })()} style={info} hovering={!!hovered} />
        </div>
      </div>

      <div className={h.below}>
        <div className={h.summary}>
          <span><b>{sum.solved}</b> accepted</span>
          <span className={h.sep} />
          <span><b>{hm(sum.minutes)}</b> practised</span>
          <span className={h.sep} />
          <span><b>{sum.active}</b> active day{sum.active === 1 ? '' : 's'}</span>
        </div>
        <span className={h.grow} />
        <div className={h.legend} title={metric === 'solved' ? 'Boxes: accepted problems per day' : 'Boxes: minutes practised per day'}>
          <span>Less</span>
          {[0, 1, 2, 3, 4].map((l) => <span key={l} className={h.key} data-l={l} />)}
          <span>More</span>
        </div>
      </div>

    </div>
  );
}

/* ---------------- Boxes: weeks as columns, days as rows ---------------- */
function Boxes({ days, metric, selected, onSelect, months, onHover }: { days: DayStat[]; metric: Metric; selected: string; onSelect: (k: string) => void; months?: boolean; onHover?: (k: string | null) => void }) {
  // pad the first week so rows line up with weekdays (Sat-first)
  const lead = dowIdx(days[0].date);
  const cells: (DayStat | null)[] = [...Array.from({ length: lead }, () => null), ...days];
  while (cells.length % 7) cells.push(null);
  const weeks: (DayStat | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  const firstOf = (w: (DayStat | null)[]) => w.find(Boolean)!;
  const monthLabels = weeks.map((w, i) => (i === 0 || firstOf(w).date.getMonth() !== firstOf(weeks[i - 1]).date.getMonth() ? MONTHS[firstOf(w).date.getMonth()] : ''));
  return (
    <div className={h.boxes} onMouseLeave={() => onHover?.(null)} style={{ ['--c' as string]: `${CELL}px`, ['--g' as string]: `${GAP}px`, ['--n' as string]: weeks.length }}>
      {months && <div className={h.monthRow}>{monthLabels.map((m, i) => <span key={i}>{m}</span>)}</div>}
      <div className={h.weeks}>
        {weeks.map((w, i) => (
          <div key={i} className={h.week}>
            {w.map((d, j) => d ? (
              <button key={d.key} type="button" className={h.cell} data-l={d.future ? undefined : level(d, metric)} data-future={d.future ? 'true' : undefined}
                data-today={d.today ? 'true' : undefined} aria-pressed={selected === d.key} disabled={d.future} onClick={() => onSelect(d.key)} title={tip(d)} aria-label={tip(d)}
                onMouseEnter={() => onHover?.(d.key)} onFocus={() => onHover?.(d.key)} />
            ) : <span key={`x${j}`} className={h.blank} />)}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Spider chart ---------------- */
function topicTotals(days: DayStat[], by: 'solved' | 'time') {
  const t: Record<string, number> = Object.fromEntries(AXES.map((a) => [a.key, 0]));
  let untagged = 0;
  for (const d of days) for (const it of d.items) {
    const v = by === 'time' ? it.m : it.o === 'deferred' ? 0 : 1;
    if (it.t && it.t in t) t[it.t] += v; else if (v) untagged += v;
  }
  return { t, untagged };
}

export function Radar({ mode, days, prev, prevLabel }: { mode: RadarMode; days: DayStat[]; prev: DayStat[]; prevLabel: string }) {
  const by = mode === 'time' ? 'time' : 'solved';
  const cur = topicTotals(days, by);
  const old = topicTotals(prev, by);
  const max = Math.max(1, ...AXES.map((a) => cur.t[a.key]), ...(mode === 'compare' ? AXES.map((a) => old.t[a.key]) : []));
  const W = 250, H = 170, cx = W / 2, cy = H / 2 + 2, R = 58;
  const pt = (i: number, f: number) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / AXES.length;
    return [cx + Math.cos(a) * R * f, cy + Math.sin(a) * R * f] as const;
  };
  const poly = (vals: number[]) => vals.map((v, i) => pt(i, v / max).join(',')).join(' ');
  const curVals = AXES.map((a) => cur.t[a.key]);
  const oldVals = AXES.map((a) => old.t[a.key]);
  const empty = curVals.every((v) => v === 0);
  const unit = (v: number) => (by === 'time' ? hm(v) : `${v} solved`);
  return (
    <figure className={h.radar} aria-label={`Topics: ${AXES.map((a, i) => `${a.label} ${unit(curVals[i])}`).join(', ')}`}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H}>
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <polygon key={f} points={AXES.map((_, i) => pt(i, f).join(',')).join(' ')} className={h.ring} />
        ))}
        {AXES.map((_, i) => { const [x, y] = pt(i, 1); return <line key={i} x1={cx} y1={cy} x2={x} y2={y} className={h.spoke} />; })}
        {mode === 'compare' && oldVals.some((v) => v > 0) && <polygon points={poly(oldVals)} className={h.prevShape} />}
        {!empty && <polygon points={poly(curVals)} className={h.shape} />}
        {!empty && curVals.map((v, i) => { const [x, y] = pt(i, v / max); return v > 0 ? <circle key={i} cx={x} cy={y} r={2.5} className={h.dot}><title>{`${AXES[i].label}: ${unit(v)}`}</title></circle> : null; })}
        {AXES.map((a, i) => {
          const [x, y] = pt(i, 1.24);
          const anchor = Math.abs(x - cx) < 4 ? 'middle' : x > cx ? 'start' : 'end';
          return (
            <text key={a.key} x={x} y={y + 3} textAnchor={anchor} className={curVals[i] > 0 ? h.axisOn : h.axis}>
              {a.label}<title>{`${a.label}: ${unit(curVals[i])}${mode === 'compare' ? ` (${prevLabel}: ${unit(oldVals[i])})` : ''}`}</title>
            </text>
          );
        })}
        {empty && <text x={cx} y={cy + 4} textAnchor="middle" className={h.axis}>No topics yet</text>}
      </svg>
      <figcaption className={h.radarCap}>
        {mode === 'compare' ? <><i className={h.capNow} />now <i className={h.capPrev} />{prevLabel}</> : by === 'time' ? 'Time by topic' : 'Solved by topic'}
        {cur.untagged > 0 && <span title="These problems have no topic in the sheet’s Topics tab"> · {by === 'time' ? hm(cur.untagged) : cur.untagged} untagged</span>}
      </figcaption>
    </figure>
  );
}

/* ---------------- Day info panel ---------------- */
const OUT_ICON = { accepted: 'check', helped: 'video', deferred: 'defer' } as const;
const OUT_COLOR = { accepted: 'var(--ok-fg)', helped: 'var(--acc)', deferred: 'var(--faint)' } as const;

function DayInfo({ s, style, hovering }: { s: DayStat; style: InfoStyle; hovering: boolean }) {
  const solved = s.solved + s.helped;
  const avg = solved ? Math.round(s.items.filter((i) => i.o !== 'deferred').reduce((a, i) => a + i.m, 0) / solved) : 0;
  const head = (
    <div className={h.infoHead}>
      <b>{s.today ? `Today · ${s.date.getDate()} ${MONTHS[s.date.getMonth()]}` : `${DOW[dowIdx(s.date)]} ${s.date.getDate()} ${MONTHS[s.date.getMonth()]}`}</b>
    </div>
  );
  const rest = !s.items.length && !s.minutes;
  let body;
  if (rest) {
    body = <div className={h.infoRest}>{s.future ? 'Not yet' : s.today ? 'Nothing yet today' : 'Rest day'}</div>;
  } else if (style === 'stack') {
    body = (
      <dl className={h.infoRows}>
        <div><dt>Solved</dt><dd>{solved}</dd></div>
        <div><dt>Time</dt><dd>{hm(s.minutes)}</dd></div>
        <div><dt>Avg each</dt><dd>{solved ? `${avg} min` : '–'}</dd></div>
        <div><dt>With help</dt><dd>{s.helped}</dd></div>
        <div><dt>Deferred</dt><dd>{s.deferred}</dd></div>
      </dl>
    );
  } else if (style === 'tiles') {
    body = (
      <div className={h.infoTiles}>
        <div><b>{solved}</b><span>solved</span></div>
        <div><b>{s.minutes >= 60 ? `${Math.floor(s.minutes / 60)}h${String(s.minutes % 60).padStart(2, '0')}` : `${s.minutes}m`}</b><span>time</span></div>
        <div><b>{solved ? `${avg}m` : '–'}</b><span>avg</span></div>
        <div><b>{s.deferred}</b><span>deferred</span></div>
      </div>
    );
  } else if (style === 'list') {
    body = (
      <>
        <div className={h.infoLine}>{solved} solved · {hm(s.minutes)}</div>
        <div className={h.infoList}>
          {s.items.map((it, i) => (
            <div key={i} className={h.infoItem} title={`${it.n} · ${it.m} min`}>
              <Icon name={OUT_ICON[it.o]} size={11} color={OUT_COLOR[it.o]} />
              <span className={h.infoName}>{it.n}</span>
              <span className={h.infoMin}>{it.m}m</span>
            </div>
          ))}
        </div>
      </>
    );
  } else {
    const total = Math.max(1, s.items.reduce((a, i) => a + i.m, 0));
    body = (
      <>
        <div className={h.infoLine}>{solved} solved · {hm(s.minutes)}</div>
        <div className={h.infoBar}>
          {s.items.map((it, i) => <span key={i} style={{ width: `${(it.m / total) * 100}%`, background: OUT_COLOR[it.o] }} title={`${it.n} · ${it.m} min`} />)}
        </div>
        <div className={h.infoKey}>
          {s.solved > 0 && <span><i style={{ background: OUT_COLOR.accepted }} />{s.solved} solo</span>}
          {s.helped > 0 && <span><i style={{ background: OUT_COLOR.helped }} />{s.helped} helped</span>}
          {s.deferred > 0 && <span><i style={{ background: OUT_COLOR.deferred }} />{s.deferred} deferred</span>}
        </div>
      </>
    );
  }
  return (
    <aside className={h.info} aria-live="polite" data-hover={hovering ? 'true' : undefined}>
      {head}
      {body}
    </aside>
  );
}

/* ---------------- Skills radar (Year view) ----------------
 * From the sheet's own tracking columns: Reading / Thinking / Coding / Debug time,
 * Submit count and "By yourself?". Blue = the whole year's average; green = the hovered day.
 */
const SKILLS: { key: 'read' | 'think' | 'code' | 'debug' | 'solo' | 'first'; label: string; full: string; max: number }[] = [
  { key: 'think', label: 'Think', full: 'Thinking time (share of solving time)', max: 0.6 },
  { key: 'read', label: 'Read', full: 'Reading time (share of solving time)', max: 0.6 },
  { key: 'code', label: 'Code', full: 'Coding time (share of solving time)', max: 0.6 },
  { key: 'debug', label: 'Debug', full: 'Debugging time (share of solving time)', max: 0.6 },
  { key: 'first', label: '1st try', full: 'Accepted on the first submission', max: 1 },
  { key: 'solo', label: 'Solo', full: 'Solved by yourself (no video or editorial)', max: 1 },
];

function skillValues(items: HistItem[]) {
  const timed = items.filter((i) => i.r != null);
  const m = timed.reduce((a, i) => a + i.m, 0);
  const acc = items.filter((i) => i.o !== 'deferred');
  if (!timed.length || !m) return null;
  return {
    read: timed.reduce((a, i) => a + (i.r ?? 0), 0) / m,
    think: timed.reduce((a, i) => a + (i.th ?? 0), 0) / m,
    code: timed.reduce((a, i) => a + (i.co ?? 0), 0) / m,
    debug: timed.reduce((a, i) => a + (i.db ?? 0), 0) / m,
    solo: acc.length ? acc.filter((i) => i.o === 'accepted').length / acc.length : 0,
    first: acc.length ? acc.filter((i) => i.s === 1).length / acc.length : 0,
  };
}

export function SkillsRadar({ year, map, day }: { year: number; map: Map<string, HistDay>; day: DayStat | null }) {
  const yearVals = useMemo(() => skillValues([...map.values()].filter((d) => d.d.startsWith(String(year))).flatMap((d) => d.i)), [map, year]);
  const dayVals = day ? skillValues(day.items) : null;
  const W = 140, H = 150, cx = W / 2, cy = 70, R = 38;
  const pt = (i: number, f: number) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / SKILLS.length;
    return [cx + Math.cos(a) * R * f, cy + Math.sin(a) * R * f] as const;
  };
  const poly = (v: NonNullable<ReturnType<typeof skillValues>>) => SKILLS.map((s, i) => pt(i, Math.min(1, v[s.key] / s.max)).join(',')).join(' ');
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  return (
    <figure className={h.skills} aria-label="Skills radar">
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H}>
        {[0.33, 0.66, 1].map((f) => <polygon key={f} points={SKILLS.map((_, i) => pt(i, f).join(',')).join(' ')} className={h.ring} />)}
        {SKILLS.map((_, i) => { const [x, y] = pt(i, 1); return <line key={i} x1={cx} y1={cy} x2={x} y2={y} className={h.spoke} />; })}
        {yearVals && <polygon points={poly(yearVals)} className={h.shape} />}
        {dayVals && <polygon points={poly(dayVals)} className={h.dayShape} />}
        {dayVals && SKILLS.map((s, i) => { const [x, y] = pt(i, Math.min(1, dayVals[s.key] / s.max)); return <circle key={s.key} cx={x} cy={y} r={2.2} className={h.dayDot} />; })}
        {SKILLS.map((s, i) => {
          const [x, y] = pt(i, 1.28);
          const anchor = Math.abs(x - cx) < 4 ? 'middle' : x > cx ? 'start' : 'end';
          return (
            <text key={s.key} x={x} y={y + 3} textAnchor={anchor} className={h.axisOn}>
              {s.label}<title>{`${s.full}: year ${yearVals ? pct(yearVals[s.key]) : '–'}${dayVals ? ` · day ${pct(dayVals[s.key])}` : ''}`}</title>
            </text>
          );
        })}
      </svg>
      <figcaption className={h.skillsCap}>
        <span><i className={h.swYear} />{year} average</span>
        <span className={dayVals ? undefined : h.capOff}><i className={h.swDay} />{day ? (dayVals ? dayLabel(day.date) : `${dayLabel(day.date)} · no data`) : 'hover a day'}</span>
      </figcaption>
    </figure>
  );
}

/* ---------------- Day detail ---------------- */
const outMeta = {
  accepted: { icon: 'check' as const, color: 'var(--ok-fg)', label: 'Accepted' },
  helped: { icon: 'video' as const, color: 'var(--acc)', label: 'Accepted with help' },
  deferred: { icon: 'defer' as const, color: 'var(--fg3)', label: 'Deferred' },
};

/** Day detail list — removed from the panel for now; kept for later use. */
export function DayDetail({ s }: { s: DayStat }) {
  const solved = s.solved + s.helped;
  return (
    <div className={h.detail}>
      <div className={h.detailHead}>
        <b>{s.today ? 'Today' : dayLabel(s.date)}</b>
        <span>{s.items.length ? `${solved} accepted · ${hm(s.minutes)}` : s.today && s.minutes ? hm(s.minutes) : 'No practice'}</span>
      </div>
      {s.items.length > 0 ? (
        <div className={h.items}>
          {s.items.map((it, i) => {
            const meta = outMeta[it.o];
            return (
              <div key={i} className={h.item} title={`${meta.label} · ${spokenDuration(it.m * 60)}`}>
                <Icon name={meta.icon} size={12} color={meta.color} />
                <span className={h.itemName}>{it.n}</span>
                {it.t && <span className={h.itemLvl}>{it.t}</span>}
                <span className={h.itemLvl}>{it.l}</span>
                <span className={h.itemMin}>{it.m} min</span>
              </div>
            );
          })}
        </div>
      ) : (
        <div className={h.empty}>{s.today ? 'Accept a problem below and it shows up here.' : 'A rest day.'}</div>
      )}
    </div>
  );
}
