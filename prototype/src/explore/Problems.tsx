import { useMemo, useState } from 'react';
import { useEffect, useRef } from 'react';
import { Icon, SegmentedControl } from '../design-system';
import { challengeTitle, sameScope, type Challenge, type ChallengeScope } from './Settings';
import { history, type Outcome } from '../data/history';
import { sheetProblems, type SheetRow } from '../data/problems';
import type { TodayLive } from './History';
import h from './history.module.css';
import p from './problems.module.css';

/* ------------------------------------------------------------------ */
/* Problems — the sheet as boxes, above History.                        */
/*  Learning: every topic on the left; the selected topic's subtopics   */
/*  as a learning path (sheet order, level of first appearance).        */
/*  Practicing → By level / By topic (icon switches, header right).     */
/*  Levels mode: level tabs in the header, that level's topics on the   */
/*  left. Hover a level tab to see its progress in the header.          */
/*  Topics mode: every topic of the sheet on the left; level choice     */
/*  sits above the grid. Legend keys under the grid filter by status.   */
/* ------------------------------------------------------------------ */

export type ProblemsMode = 'level' | 'topic';
export type ProblemsArea = 'learn' | 'practice';
export type ProblemsPalette = 'sky' | 'green' | 'teal' | 'indigo' | 'amber';
export const paletteOptions: { value: ProblemsPalette; label: string; note: string }[] = [
  { value: 'sky', label: 'Sky', note: 'Same as History, for comparison.' },
  { value: 'green', label: 'A · Green', note: 'The app’s “accepted” green (the ✓ badge, the Coding phase). Reads as “solved” straight away; the strongest meaning, but green also marks a finished topic ring.' },
  { value: 'teal', label: 'B · Teal', note: 'Between Sky and Green: clearly different from History but in the same cool family. Calm, and it carries no extra meaning.' },
  { value: 'indigo', label: 'C · Indigo', note: 'A deeper, violet-leaning sibling of Sky. Elegant and on-brand, but the two blocks sit closer together than with Green or Teal.' },
  { value: 'amber', label: 'D · Amber', note: 'The Thinking-phase amber. The strongest contrast with History, and warm; it can read as “warning” at a glance.' },
];
const SIDE_W = 232;
const ROWS = 12; // ~1.7× History's 7-row grid
const MAX_COLS = 20;

const LEVELS = ['A', 'B', 'C1', 'C2', 'D1', 'D2', 'D3'] as const;
type Level = (typeof LEVELS)[number];
type Status = 'todo' | 'deferred' | 'helped' | 'accepted';

const TOPIC_LABEL: Record<string, string> = {
  adhoc: 'Ad hoc', math: 'Math', graph: 'Graph', dp: 'DP', geometry: 'Geometry', greedy: 'Greedy', implementation: 'Implementation',
  'segment tree': 'Segment tree', 'brute force': 'Brute force', 'string processing': 'Strings', 'binary search': 'Binary search',
  'data structures': 'Data structures', 'two pointers': 'Two pointers', backtrack: 'Backtracking', 'game theory': 'Game theory',
  rmq: 'RMQ', simulation: 'Simulation', bst: 'BST', search: 'Search', '': 'Untagged',
};
const STATUS_LABEL: Record<Status, string> = { todo: 'Not started', deferred: 'Deferred', helped: 'Accepted with help', accepted: 'Accepted' };
const STATUS_L: Record<Status, 0 | 1 | 2 | 4> = { todo: 0, deferred: 1, helped: 2, accepted: 4 };

interface Row { i: number; code: string; name: string; level: Level; topic: string; judge: string; video: boolean; kind: string; diff: number | null; subs: string[]; status: Status; minutes: number }

function buildStatus(live: TodayLive) {
  const st = new Map<string, { o: Outcome; m: number }>();
  const add = (c: string, o: Outcome, m: number) => {
    const prev = st.get(c);
    // An accept wins over an earlier deferral; time adds up across attempts
    st.set(c, { o: prev && prev.o !== 'deferred' && o === 'deferred' ? prev.o : o, m: (prev?.m ?? 0) + m });
  };
  for (const d of history) for (const it of d.i) add(it.c, it.o, it.m);
  for (const it of live.items) add(it.c, it.o, it.m);
  return st;
}

const toRow = (r: SheetRow, i: number, st: Map<string, { o: Outcome; m: number }>): Row => {
  const s = st.get(r[0]);
  return { i, code: r[0], name: r[1], level: r[2] as Level, topic: r[3], judge: r[4], video: r[5] === 1, kind: r[6], diff: r[7], subs: r[8], status: s ? (s.o as Status) : 'todo', minutes: s?.m ?? 0 };
};

function hm(min: number) {
  const hh = Math.floor(min / 60), m = min % 60;
  return hh ? (m ? `${hh} h ${m} min` : `${hh} h`) : `${m} min`;
}

const isDone = (r: Row) => r.status === 'accepted' || r.status === 'helped';
interface Stat { done: number; n: number; helped: number; deferred: number }
const statOf = (rows: Row[]): Stat => ({ done: rows.filter(isDone).length, n: rows.length, helped: rows.filter((r) => r.status === 'helped').length, deferred: rows.filter((r) => r.status === 'deferred').length });

function topicList(rows: Row[]) {
  const m = new Map<string, Row[]>();
  for (const r of rows) m.set(r.topic, [...(m.get(r.topic) ?? []), r]);
  // biggest first; "Untagged" always last
  return [...m.entries()].map(([t, rs]) => [t, statOf(rs)] as const).sort((a, b) => (a[0] === '' ? 1 : b[0] === '' ? -1 : b[1].n - a[1].n));
}

/* ---------------- Subtopics (the tags after a problem's first tag, as the sheet writes them) ---------------- */
const ACRONYMS = new Set(['dfs', 'bfs', 'mst', 'dsu', 'scc', 'kmp', 'gcd', 'lcm', 'lcs', 'lis', 'stl', 'mcm', 'ccw', 'pip', 'dp', 'xor', 'rmq', 'bst', 'lca', 'fft', 'cc', 'd&c', '1d', '2d', '3d', 'bf', 'bit', 'sat', 'mex', 'lps']);
/** Display only: underscores → spaces, known acronyms upper-case, first letter capitalised. The words are the sheet's. */
export function subLabel(tag: string) {
  const s = tag.replace(/_/g, ' ').split(' ').map((w) => w.split('-').map((p) => (ACRONYMS.has(p) ? p.toUpperCase() : p)).join('-')).join(' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}
interface Sub { tag: string; n: number; done: number; first: number; level: Level }
function subtopicsOf(rows: Row[]): Sub[] {
  const m = new Map<string, Sub>();
  for (const r of rows) for (const t of r.subs) {
    const x = m.get(t) ?? { tag: t, n: 0, done: 0, first: r.i, level: r.level };
    x.n++; if (isDone(r)) x.done++;
    m.set(t, x);
  }
  return [...m.values()].sort((a, b) => a.first - b.first); // sheet order = the order the sheet teaches them
}
const subState = (x: Sub) => (x.done === 0 ? 'y' : x.done === x.n ? 'c' : 'l') as 'y' | 'l' | 'c';
/** Main list: subtopics with 3+ problems (at least the 8 biggest); the long tail folds under "+N smaller". */
function splitSubs(subs: Sub[]) {
  let main = subs.filter((x) => x.n >= 3);
  if (main.length < 8) { const keep = new Set([...subs].sort((a, b) => b.n - a.n).slice(0, 8).map((x) => x.tag)); main = subs.filter((x) => keep.has(x.tag)); }
  const set = new Set(main.map((x) => x.tag));
  return { main, rest: subs.filter((x) => !set.has(x.tag)) };
}

export function ProblemsPanel({ live, currentCode, initialMode = 'level', initialArea = 'practice', palette = 'sky', challenges = [], onChallenge }: { live: TodayLive; currentCode?: string; initialMode?: ProblemsMode; initialArea?: ProblemsArea; palette?: ProblemsPalette; challenges?: Challenge[]; onChallenge?: (scope: ChallengeScope) => void }) {
  const st = useMemo(() => buildStatus(live), [live]);
  const all = useMemo(() => sheetProblems.map((r, i) => toRow(r, i, st)), [st]);
  const [area, setArea] = useState<ProblemsArea>(initialArea);
  const [mode, setMode] = useState<ProblemsMode>(initialMode);
  // Learning
  const [learnTopic, setLearnTopic] = useState<string>('graph');
  const [showAllSubs, setShowAllSubs] = useState(false);
  const [pathEnd, setPathEnd] = useState(false);
  // Levels mode
  const [level, setLevel] = useState<Level>('C1');
  const [levelTopic, setLevelTopic] = useState<string | null>(null);
  // Topics mode
  const [topic, setTopic] = useState<string>('graph');
  const [topicLevel, setTopicLevel] = useState<Level | 'all'>('all');
  // Shared
  const [hoverLevel, setHoverLevel] = useState<Level | 'all' | null>(null);
  const [focusStatus, setFocusStatus] = useState<Status | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [listEnd, setListEnd] = useState(false);

  const inLevel = useMemo(() => all.filter((r) => r.level === level), [all, level]);
  const inTopic = useMemo(() => all.filter((r) => r.topic === topic), [all, topic]);
  const sidebar = useMemo(() => (mode === 'level' ? topicList(inLevel) : topicList(all)), [mode, inLevel, all]);
  const shown = mode === 'level'
    ? (levelTopic == null ? inLevel : inLevel.filter((r) => r.topic === levelTopic))
    : (topicLevel === 'all' ? inTopic : inTopic.filter((r) => r.level === topicLevel));
  const sum = statOf(shown);
  const focus = hovered != null ? all[hovered] : selected != null ? all[selected] : undefined;

  const learnTopics = useMemo(() => {
    const m = new Map<string, Row[]>();
    for (const r of all) if (r.topic && r.subs.length) m.set(r.topic, [...(m.get(r.topic) ?? []), r]);
    return [...m.entries()].map(([t, rs]) => { const subs = subtopicsOf(rs); return [t, { done: subs.filter((x) => x.done > 0).length, n: subs.length, helped: 0, deferred: 0 }] as const; })
      .sort((a, b) => b[1].n - a[1].n);
  }, [all]);
  const learnSubs = useMemo(() => subtopicsOf(all.filter((r) => r.topic === learnTopic)), [all, learnTopic]);
  const learnSplit = splitSubs(learnSubs);
  const nextUp = learnSubs.find((x) => x.done === 0 && learnSplit.main.includes(x));
  const learnStarted = learnSubs.filter((x) => x.done > 0).length, learnCovered = learnSubs.filter((x) => subState(x) === 'c').length;

  const scope: ChallengeScope = area === 'learn' ? { kind: 'topic', topic: learnTopic } : mode === 'level'
    ? (levelTopic == null ? { kind: 'level', level } : { kind: 'topicLevel', level, topic: levelTopic })
    : (topicLevel === 'all' ? { kind: 'topic', topic } : { kind: 'topicLevel', level: topicLevel, topic });
  const existing = challenges.find((c) => sameScope(c, scope));
  const scopeSum = area === 'learn' ? statOf(all.filter((r) => r.topic === learnTopic)) : sum;
  const scopeDone = scopeSum.n > 0 && scopeSum.done === scopeSum.n;
  const resetPick = () => { setSelected(null); setListEnd(false); };
  const levelStatFor = (l: Level | 'all') => statOf(mode === 'level' ? all.filter((r) => r.level === l) : l === 'all' ? inTopic : inTopic.filter((r) => r.level === l));
  const onTabHover = (e: React.MouseEvent) => {
    const b = (e.target as HTMLElement).closest('button');
    setHoverLevel(b ? (b.textContent as Level) : null);
  };

  // Header stat: Levels → the hovered (else selected) level; Topics → the topic at the hovered (else selected) level
  const hl = hoverLevel ?? (mode === 'level' ? level : topicLevel);
  const hs = mode === 'level' ? levelStatFor(hl as Level) : levelStatFor(hl);
  const hovering = hoverLevel != null;
  const headLabel = mode === 'level' ? (hovering ? `Level ${hl}` : '') : `${TOPIC_LABEL[topic]}${hl !== 'all' ? ` · ${hl}` : ''}`;

  return (
    <div className={`${h.panel} ${p.pal}`} data-pal={palette}>
      <div className={h.head}>
        {area === 'learn' ? (
          <span className={p.headStat} title={`${learnStarted} of ${learnSubs.length} subtopics started · ${learnCovered} covered`}>
            <MiniRing f={learnSubs.length ? learnStarted / learnSubs.length : 0} size={16} />
            <span className={p.headName}>{TOPIC_LABEL[learnTopic]}</span>
            <span>{learnStarted} of {learnSubs.length} subtopics started</span>
            {learnCovered > 0 && <span className={p.headExtra}>· {learnCovered} covered</span>}
          </span>
        ) : <>
        {mode === 'level' && (
          <span onMouseOver={onTabHover} onMouseLeave={() => setHoverLevel(null)}>
            <SegmentedControl label="Sheet level" value={level} onChange={(l) => { setLevel(l); setLevelTopic(null); resetPick(); }} options={LEVELS.map((l) => ({ value: l, label: l }))} />
          </span>
        )}
        <span className={p.headStat} data-hover={hovering ? 'true' : undefined} title={`${hs.done} of ${hs.n} accepted`}>
          <MiniRing f={hs.n ? hs.done / hs.n : 0} size={16} />
          {headLabel && <span className={p.headName}>{headLabel}</span>}
          <span>{hs.done} of {hs.n}</span>
          {(hovering || mode === 'topic') && hs.helped > 0 && <span className={p.headExtra}>· {hs.helped} with help</span>}
          {(hovering || mode === 'topic') && hs.deferred > 0 && <span className={p.headExtra}>· {hs.deferred} deferred</span>}
        </span>
        </>}
        <span className={h.grow} />
        {area === 'practice' && (
          <IconSwitch label="Practise by" value={mode} onChange={(v) => { setMode(v); resetPick(); }}
            items={[{ value: 'topic', icon: 'byTopic', title: 'By topic' }, { value: 'level', icon: 'byLevel', title: 'By level' }]} />
        )}
        <IconSwitch label="Learning or practicing" value={area} onChange={(v) => { setArea(v); resetPick(); setHovered(null); }}
          items={[{ value: 'learn', icon: 'bookBulb', title: 'Learning' }, { value: 'practice', icon: 'practicing', title: 'Practicing' }]} />
      </div>

      <div className={h.gridBlock}>
        {area === 'learn' ? (
          <div className={p.sideGrid}>
            <aside className={p.topicCol} style={{ width: SIDE_W }} aria-label="Topics">
              <div className={p.topicList} data-mode="learn" data-end={listEnd ? 'true' : undefined} onScroll={(e) => { const el = e.currentTarget; setListEnd(el.scrollTop + el.clientHeight >= el.scrollHeight - 2); }}>
                {learnTopics.map(([t, s]) => (
                  <TopicRow key={t} on={learnTopic === t} onClick={() => { setLearnTopic(t); setShowAllSubs(false); setPathEnd(false); }} label={TOPIC_LABEL[t] ?? t} s={s}
                    tip={`${s.done} of ${s.n} subtopics started`} />
                ))}
              </div>
            </aside>
            <div className={`${p.gridCol} ${p.learnCol}`}>
              <div className={p.pathHead}>In the order the sheet teaches them</div>
              <ol className={p.path} key={learnTopic} data-end={pathEnd ? 'true' : undefined} aria-label={`${TOPIC_LABEL[learnTopic]} subtopics`}
                onScroll={(e) => { const el = e.currentTarget; setPathEnd(el.scrollTop + el.clientHeight >= el.scrollHeight - 2); }}>
                {(showAllSubs ? learnSubs : learnSplit.main).map((x) => {
                  const k = subState(x), next = x === nextUp;
                  return (
                    <li key={x.tag} className={p.pathRow} data-state={k} data-next={next ? 'true' : undefined}
                      title={`${subLabel(x.tag)} · ${x.done} of ${x.n} solved · first in ${x.level}`}>
                      <span className={p.pathLv}>{x.level}</span>
                      <SubRing x={x} />
                      <span className={p.pathName}>{subLabel(x.tag)}</span>
                      {next ? <span className={p.nextUp}>Next up</span> : k !== 'y' && <span className={p.pathCt}>{x.done}/{x.n}</span>}
                    </li>
                  );
                })}
                {learnSplit.rest.length > 0 && (
                  <li className={p.pathMore}>
                    <button type="button" onClick={() => setShowAllSubs((v) => !v)}>
                      {showAllSubs ? 'Show main subtopics only' : `+ ${learnSplit.rest.length} smaller subtopics`}
                    </button>
                  </li>
                )}
              </ol>
            </div>
          </div>
        ) : (
        <div className={p.sideGrid}>
          <aside className={p.topicCol} style={{ width: SIDE_W }} aria-label="Topics">
            {mode === 'level' && <TopicRow on={levelTopic == null} onClick={() => { setLevelTopic(null); resetPick(); }} label="All topics" s={statOf(inLevel)} />}
            <div className={p.topicList} data-mode={mode} data-end={listEnd ? 'true' : undefined} onScroll={(e) => { const el = e.currentTarget; setListEnd(el.scrollTop + el.clientHeight >= el.scrollHeight - 2); }}>
              {sidebar.map(([t, s]) => {
                const on = mode === 'level' ? levelTopic === t : topic === t;
                const pick = () => { if (mode === 'level') setLevelTopic(on ? null : t); else { setTopic(t); setTopicLevel('all'); } resetPick(); };
                return <TopicRow key={t} on={on} onClick={pick} label={TOPIC_LABEL[t] ?? t} s={s} muted={t === ''} />;
              })}
            </div>
          </aside>
          <div className={p.gridCol}>
            {mode === 'topic' && (
              <div className={p.levelPick} role="radiogroup" aria-label="Level" onMouseOver={onTabHover} onMouseLeave={() => setHoverLevel(null)}>
                {(['all', ...LEVELS] as const).map((l) => {
                  const s = levelStatFor(l);
                  return (
                    <button key={l} type="button" role="radio" aria-checked={topicLevel === l} disabled={s.n === 0} onClick={() => { setTopicLevel(l); resetPick(); }}
                      title={s.n ? `${TOPIC_LABEL[topic]}${l === 'all' ? '' : ` · ${l}`}: ${s.done} of ${s.n}` : `No ${TOPIC_LABEL[topic]} problems in ${l}`}>
                      {l === 'all' ? 'All' : l}
                    </button>
                  );
                })}
              </div>
            )}
            <Grid rows={shown} focusStatus={focusStatus} currentCode={currentCode} selected={selected} showLevel={mode === 'topic'} onSelect={(i) => setSelected(selected === i ? null : i)} onHover={setHovered} />
          </div>
        </div>
        )}
      </div>

      <div className={h.below}>
        {focus && area === 'practice' ? (
          <div className={`${h.summary} ${p.hoverLine}`}>
            <span className={p.hoverName}>{focus.name}</span>
            <span className={h.sep} />
            <span>{mode === 'topic' ? focus.level : TOPIC_LABEL[focus.topic]}</span>
            <span className={h.sep} />
            <span>{focus.judge}</span>
            <span className={h.sep} />
            <span>{focus.status === 'helped' ? 'With help' : STATUS_LABEL[focus.status]}{focus.minutes ? ` · ${hm(focus.minutes)}` : ''}</span>
          </div>
        ) : (
          <button type="button" className={p.challengeBtn} disabled={scopeDone} onClick={() => onChallenge?.(scope)}
            title={scopeDone ? 'All done here' : existing ? `Open the “${challengeTitle(scope)}” challenge` : `Start a challenge: ${challengeTitle(scope)}`}>
            <Icon name="trophy" size={14} />
            {scopeDone ? 'All done here' : existing ? <>Challenge · <b>{challengeTitle(scope)}</b></> : <>Start challenge · <b>{challengeTitle(scope)}</b></>}
          </button>
        )}
        {!(focus && area === 'practice') && <span className={h.grow} />}
        {area === 'practice' && !focus && <StatusInfo sum={sum} focusStatus={focusStatus} onFocus={setFocusStatus} />}
        {area === 'learn' && (
          <span className={`${h.legend} ${p.learnKey}`} aria-label="Subtopic states">
            <span><SubRing x={{ done: 0, n: 1 }} />Not yet</span>
            <span><SubRing x={{ done: 1, n: 2 }} />Learning</span>
            <span><SubRing x={{ done: 1, n: 1 }} />Covered</span>
          </span>
        )}
      </div>
    </div>
  );
}

/* ---------------- Boxes: one per problem, sheet order, column by column ---------------- */
function Grid({ rows, focusStatus, currentCode, selected, showLevel, onSelect, onHover }: { rows: Row[]; focusStatus: Status | null; currentCode?: string; selected: number | null; showLevel?: boolean; onSelect: (i: number) => void; onHover: (i: number | null) => void }) {
  const R = Math.max(ROWS, Math.ceil(rows.length / MAX_COLS));
  const cols = Math.max(1, Math.ceil(rows.length / R));
  return (
    <div className={`${h.boxes} ${p.boxes}`} onMouseLeave={() => onHover(null)} style={{ ['--c' as string]: '14px', ['--g' as string]: '2px', ['--n' as string]: cols, ['--r' as string]: R }}>
      <div className={p.grid}>
        {rows.map((r) => {
          const tip = `${r.name} · ${showLevel ? r.level : TOPIC_LABEL[r.topic]} · ${STATUS_LABEL[r.status]}`;
          return (
            <button key={r.i} type="button" className={h.cell} data-l={STATUS_L[r.status]} data-today={r.code === currentCode ? 'true' : undefined}
              data-dim={focusStatus && r.status !== focusStatus ? 'true' : undefined} aria-pressed={selected === r.i} title={tip} aria-label={tip}
              onClick={() => onSelect(r.i)} onMouseEnter={() => onHover(r.i)} onFocus={() => onHover(r.i)} />
          );
        })}
      </div>
      {rows.length === 0 && <span className={p.none}>No problems</span>}
    </div>
  );
}

function TopicRow({ on, onClick, label, s, muted, tip }: { on: boolean; onClick: () => void; label: string; s: Stat; muted?: boolean; tip?: string }) {
  return (
    <button type="button" className={p.topic} aria-pressed={on} data-muted={muted ? 'true' : undefined} onClick={onClick} title={tip ?? (muted ? `No topic in the sheet’s Topics tab · ${s.done} of ${s.n} accepted` : `${s.done} of ${s.n} accepted`)}>
      <span className={p.topicName}>{label}</span>
      <span className={p.topicCount}>{s.done}/{s.n}</span>
      <MiniRing f={s.n ? s.done / s.n : 0} />
    </button>
  );
}

function MiniRing({ f, size = 14 }: { f: number; size?: number }) {
  const r = size / 2 - 1.5, c = 2 * Math.PI * r, m = size / 2;
  return (
    <svg className={p.ring} width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <circle cx={m} cy={m} r={r} className={p.ringTrack} />
      {f > 0 && <circle cx={m} cy={m} r={r} className={p.ringFill} data-full={f >= 1 ? 'true' : undefined} strokeDasharray={`${f * c} ${c}`} transform={`rotate(-90 ${m} ${m})`} />}
    </svg>
  );
}

/* ---------------- ⓘ: legend + counts + status filter, in a popup ---------------- */
function StatusInfo({ sum, focusStatus, onFocus }: { sum: Stat; focusStatus: Status | null; onFocus: (s: Status | null) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', h); document.addEventListener('keydown', k);
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k); };
  }, [open]);
  const counts: Record<Status, number> = { todo: sum.n - sum.done - sum.deferred, deferred: sum.deferred, helped: sum.helped, accepted: sum.done - sum.helped };
  return (
    <span className={p.infoWrap} ref={ref}>
      {focusStatus && (
        <button type="button" className={p.filterTag} onClick={() => onFocus(null)} title="Show all">
          <span className={h.key} data-l={STATUS_L[focusStatus]} />{SHORT[focusStatus]}<Icon name="dismiss" size={10} />
        </button>
      )}
      <button type="button" className={p.infoBtn} aria-expanded={open} aria-haspopup="dialog" aria-label="What the colours mean" title="What the colours mean" onClick={() => setOpen((o) => !o)}>
        <Icon name="info" size={16} />
      </button>
      {open && (
        <div className={p.infoPop} role="dialog" aria-label="Box colours">
          <div className={p.infoPopHead}>Box colours <span>Click one to show only it</span></div>
          {(['accepted', 'helped', 'deferred', 'todo'] as Status[]).map((st) => (
            <button key={st} type="button" className={p.infoRow} aria-pressed={focusStatus === st} onClick={() => onFocus(focusStatus === st ? null : st)}>
              <span className={h.key} data-l={STATUS_L[st]} />
              <span className={p.infoName}>{STATUS_LABEL[st]}</span>
              <span className={p.infoNum}>{counts[st]}</span>
            </button>
          ))}
          <div className={p.infoFoot}><span className={p.ringKey} />Ring: the problem open in the card</div>
        </div>
      )}
    </span>
  );
}
const SHORT: Record<Status, string> = { todo: 'To do', deferred: 'Deferred', helped: 'With help', accepted: 'Accepted' };

/* Subtopic state ring: empty (not yet) · partial arc (learning) · filled with a check (covered) */
function SubRing({ x }: { x: { done: number; n: number } }) {
  const r = 5.5, c = 2 * Math.PI * r, f = x.n ? x.done / x.n : 0, full = f >= 1;
  return (
    <svg className={p.ring} width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <circle cx="7" cy="7" r={r} className={full ? p.subFull : p.ringTrack} />
      {f > 0 && !full && <circle cx="7" cy="7" r={r} className={p.ringFill} strokeDasharray={`${f * c} ${c}`} transform="rotate(-90 7 7)" />}
      {full && <path d="M4.4 7.2l1.7 1.7 3.5-3.7" className={p.subCheck} />}
    </svg>
  );
}

/* Icon-only segmented switch (Learning / Practicing, By topic / By level) */
function IconSwitch<T extends string>({ label, value, onChange, items }: { label: string; value: T; onChange: (v: T) => void; items: { value: T; icon: Parameters<typeof Icon>[0]['name']; title: string }[] }) {
  return (
    <span className={p.iconSwitch} role="radiogroup" aria-label={label}>
      {items.map((it) => (
        <button key={it.value} type="button" role="radio" aria-checked={value === it.value} aria-label={it.title} title={it.title} onClick={() => onChange(it.value)}>
          <Icon name={it.icon} size={16} />
        </button>
      ))}
    </span>
  );
}
