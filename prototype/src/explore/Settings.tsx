import { useMemo, useState, type ReactNode } from 'react';
import { Icon, Select, SegmentedControl, SettingRow, Stepper, Switch, TimeSelect } from '../design-system';
import { history } from '../data/history';
import { sheetProblems } from '../data/problems';
import type { ProblemsPalette } from './Problems';
import p from './problems.module.css';
import s from './settings.module.css';

/* ------------------------------------------------------------------ */
/* Settings — opens in place of the card (gear, top row, far right).    */
/*  Habit · Session · Challenges · Appearance                          */
/*  Progress numbers are real: sample history × Junior Sheet rows.     */
/* ------------------------------------------------------------------ */

const LEVELS = ['A', 'B', 'C1', 'C2', 'D1', 'D2', 'D3'] as const;
type Level = (typeof LEVELS)[number];
const DOW = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri']; // Saturday-first (Cairo)
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const TODAY = new Date(2026, 11, 7); // prototype "today"
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parse = (k: string) => { const [a, b, c] = k.split('-').map(Number); return new Date(a, b - 1, c); };
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const dayDiff = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / 86400000);
const dowIdx = (d: Date) => (d.getDay() + 1) % 7;
const short = (d: Date) => `${DOW[dowIdx(d)]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
function hm(min: number) { const h = Math.floor(min / 60), m = min % 60; return h ? (m ? `${h} h ${m} min` : `${h} h`) : `${m} min`; }

const TOPICS: [string, string][] = [
  ['graph', 'Graph'], ['math', 'Math'], ['adhoc', 'Ad hoc'], ['dp', 'DP'], ['geometry', 'Geometry'], ['greedy', 'Greedy'], ['implementation', 'Implementation'],
  ['segment tree', 'Segment tree'], ['brute force', 'Brute force'], ['string processing', 'Strings'], ['binary search', 'Binary search'], ['data structures', 'Data structures'],
  ['two pointers', 'Two pointers'], ['backtrack', 'Backtracking'], ['game theory', 'Game theory'],
];
const topicName = (t: string) => TOPICS.find(([k]) => k === t)?.[1] ?? t;

/* ---------------- Settings model ---------------- */
export interface Habit { on: boolean; time: string; minutes: number; days: boolean[]; remind: 'off' | '5' | '10' | '15'; autoStart: boolean }
export interface SessionCfg { ends: 'time' | 'problems' | 'open'; minutes: number; problems: number; problemMin: number; sheetPacing: boolean; clock: 'countdown' | 'stopwatch'; onEnd: 'summary' | 'quiet' }
export type ChallengeKind = 'level' | 'topic' | 'topicLevel';
export interface Challenge { id: string; kind: ChallengeKind; level?: Level; topic?: string; start: string; due: string }
export type ChallengeScope = Pick<Challenge, 'kind' | 'level' | 'topic'>;
export interface SettingsModel { habit: Habit; session: SessionCfg; challenges: Challenge[]; palette: ProblemsPalette }

export const defaultSettings: SettingsModel = {
  habit: { on: true, time: '20:00', minutes: 60, days: [true, true, true, true, true, true, false], remind: '10', autoStart: true },
  session: { ends: 'time', minutes: 90, problems: 3, problemMin: 30, sheetPacing: false, clock: 'countdown', onEnd: 'summary' },
  challenges: [
    { id: 'c1', kind: 'topicLevel', topic: 'graph', level: 'C1', start: '2026-11-23', due: '2026-12-27' },
    { id: 'c2', kind: 'level', level: 'C1', start: '2026-11-01', due: '2027-03-31' },
  ],
  palette: 'teal',
};

export const challengeTitle = (c: Pick<Challenge, 'kind' | 'level' | 'topic'>) =>
  c.kind === 'level' ? `Finish level ${c.level}` : c.kind === 'topic' ? `Finish ${topicName(c.topic!)}` : `${topicName(c.topic!)} in ${c.level}`;

/** First accepted date per problem code, and per-day minutes per code. */
function useHistoryIndex() {
  return useMemo(() => {
    const firstAccept = new Map<string, string>();
    const perDay = new Map<string, { c: string; m: number; o: string }[]>();
    for (const d of history) {
      perDay.set(d.d, d.i.map((i) => ({ c: i.c, m: i.m, o: i.o })));
      for (const i of d.i) if (i.o !== 'deferred' && !firstAccept.has(i.c)) firstAccept.set(i.c, d.d);
    }
    return { firstAccept, perDay };
  }, []);
}

function scopeCodes(c: Pick<Challenge, 'kind' | 'level' | 'topic'>) {
  return sheetProblems.filter((r) => (c.kind === 'topic' || r[2] === c.level) && (c.kind === 'level' || r[3] === c.topic)).map((r) => r[0]);
}

function progressOf(c: Challenge, idx: ReturnType<typeof useHistoryIndex>) {
  const codes = scopeCodes(c);
  const set = new Set(codes);
  const start = parse(c.start), due = parse(c.due);
  const done = codes.filter((k) => idx.firstAccept.has(k)).length;
  const doneAtStart = codes.filter((k) => { const f = idx.firstAccept.get(k); return f != null && f < c.start; }).length;
  const totalDays = Math.max(1, dayDiff(start, due));
  const elapsed = Math.min(totalDays, Math.max(0, dayDiff(start, TODAY)));
  const expected = Math.round(doneAtStart + ((codes.length - doneAtStart) * elapsed) / totalDays);
  const left = codes.length - done;
  const daysLeft = Math.max(0, dayDiff(TODAY, due));
  // Last 14 days: problems first accepted that day + sessions (days with time on this challenge)
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = addDays(TODAY, i - 13), k = iso(d);
    const items = (idx.perDay.get(k) ?? []).filter((x) => set.has(x.c));
    const solved = items.filter((x) => idx.firstAccept.get(x.c) === k).length;
    return { d, k, solved, minutes: items.reduce((a, x) => a + x.m, 0), before: k < c.start };
  });
  let sessions = 0, minutes = 0;
  for (const [k, items] of idx.perDay) if (k >= c.start) { const mine = items.filter((x) => set.has(x.c)); if (mine.length) { sessions++; minutes += mine.reduce((a, x) => a + x.m, 0); } }
  const perDay = daysLeft ? left / daysLeft : left;
  return { n: codes.length, done, left, expected, daysLeft, days, sessions, minutes, perDay, delta: done - expected };
}

/* ---------------- View ---------------- */
type Tab = 'habit' | 'session' | 'challenges' | 'appearance';

export function SettingsView({ value, onChange, onClose, theme, onTheme, openChallenge }: { value: SettingsModel; onChange: (v: SettingsModel) => void; onClose: () => void; theme: 'light' | 'dark'; onTheme: (t: 'light' | 'dark') => void; openChallenge?: ChallengeScope }) {
  const [tab, setTab] = useState<Tab>(openChallenge ? 'challenges' : 'habit');
  const set = <K extends keyof SettingsModel>(k: K, v: SettingsModel[K]) => onChange({ ...value, [k]: v });
  return (
    <section className={`${s.view} ${p.pal}`} data-pal={value.palette} aria-label="Settings">
      <div className={s.head}>
        <button type="button" className={s.back} onClick={onClose} aria-label="Back to the tray" title="Back"><Icon name="back" size={16} /></button>
        <h2 className={s.title}>Settings</h2>
      </div>
      <div className={s.tabs}>
        <SegmentedControl label="Settings section" value={tab} onChange={setTab} options={[
          { value: 'habit', label: 'Daily habit' }, { value: 'session', label: 'Session' }, { value: 'challenges', label: 'Challenges' }, { value: 'appearance', label: 'Appearance' },
        ]} />
      </div>
      <div className={s.body} key={tab}>
        {tab === 'habit' && <HabitTab h={value.habit} onChange={(v) => set('habit', v)} />}
        {tab === 'session' && <SessionTab c={value.session} onChange={(v) => set('session', v)} />}
        {tab === 'challenges' && <ChallengesTab list={value.challenges} onChange={(v) => set('challenges', v)} habitDays={value.habit.days.filter(Boolean).length} draft={openChallenge} />}
        {tab === 'appearance' && <AppearanceTab palette={value.palette} onPalette={(v) => set('palette', v)} theme={theme} onTheme={onTheme} />}
      </div>
    </section>
  );
}

function Group({ title, icon, children, aside }: { title: string; icon: Parameters<typeof Icon>[0]['name']; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className={s.group}>
      <div className={s.groupHead}><Icon name={icon} size={16} color="var(--fg3)" /><span>{title}</span>{aside && <span className={s.groupAside}>{aside}</span>}</div>
      <div className={s.rows}>{children}</div>
    </div>
  );
}

/* ---------------- Daily habit ---------------- */
function HabitTab({ h, onChange }: { h: Habit; onChange: (v: Habit) => void }) {
  const daysText = h.days.every(Boolean) ? 'every day' : DOW.filter((_, i) => h.days[i]).join(', ');
  const [hh, mm] = h.time.split(':').map(Number);
  const timeText = `${((hh + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${hh < 12 ? 'AM' : 'PM'}`;
  return (
    <>
      <Group title="Practice habit" icon="habit" aside={<Switch checked={h.on} onChange={(on) => onChange({ ...h, on })} label="Daily practice habit" />}>
        <div className={s.dim} data-off={!h.on ? 'true' : undefined}>
          <SettingRow label="Start at" hint="The tray opens and the session is ready at this time">
            <TimeSelect label="Start time" value={h.time} onChange={(time) => onChange({ ...h, time })} />
          </SettingRow>
          <SettingRow label="Length" hint="How long the habit session lasts">
            <Stepper label="habit length" value={h.minutes} min={15} max={240} step={15} format={hm} onChange={(minutes) => onChange({ ...h, minutes })} />
          </SettingRow>
          <SettingRow label="Days">
            <span className={s.days} role="group" aria-label="Practice days">
              {DOW.map((d, i) => (
                <button key={d} type="button" aria-pressed={h.days[i]} onClick={() => onChange({ ...h, days: h.days.map((v, j) => (j === i ? !v : v)) })}>{d.slice(0, 2)}</button>
              ))}
            </span>
          </SettingRow>
          <SettingRow label="Remind me" hint="A quiet notification, never a sound">
            <SegmentedControl label="Reminder" value={h.remind} onChange={(remind) => onChange({ ...h, remind })} options={[{ value: 'off', label: 'Off' }, { value: '5', label: '5 min' }, { value: '10', label: '10 min' }, { value: '15', label: '15 min' }]} />
          </SettingRow>
          <SettingRow label="Start the session timer by itself" hint="Otherwise it waits for you to press ▶">
            <Switch checked={h.autoStart} onChange={(autoStart) => onChange({ ...h, autoStart })} label="Start the session timer at the habit time" />
          </SettingRow>
        </div>
      </Group>
      <div className={s.summaryLine}>{h.on ? <>Every <b>{daysText}</b> at <b>{timeText}</b> for <b>{hm(h.minutes)}</b>.</> : 'Habit is off.'}</div>
    </>
  );
}

/* ---------------- Session ---------------- */
function SessionTab({ c, onChange }: { c: SessionCfg; onChange: (v: SessionCfg) => void }) {
  return (
    <>
      <Group title="Session" icon="timer">
        <SettingRow label="A session ends" hint={c.ends === 'open' ? 'You stop when you like; the session ring just counts problems' : c.ends === 'time' ? 'The ring at the bottom right fills with time' : 'The ring at the bottom right fills with accepted problems'}>
          <SegmentedControl label="Session ends" value={c.ends} onChange={(ends) => onChange({ ...c, ends })} options={[{ value: 'time', label: 'After a time' }, { value: 'problems', label: 'After N problems' }, { value: 'open', label: 'Open' }]} />
        </SettingRow>
        {c.ends === 'time' && (
          <SettingRow label="Session length"><Stepper label="session length" value={c.minutes} min={15} max={300} step={15} format={hm} onChange={(minutes) => onChange({ ...c, minutes })} /></SettingRow>
        )}
        {c.ends === 'problems' && (
          <SettingRow label="Problems per session"><Stepper label="problems per session" value={c.problems} min={1} max={12} onChange={(problems) => onChange({ ...c, problems })} /></SettingRow>
        )}
        <SettingRow label="When it ends">
          <SegmentedControl label="When the session ends" value={c.onEnd} onChange={(onEnd) => onChange({ ...c, onEnd })} options={[{ value: 'summary', label: 'Show a summary' }, { value: 'quiet', label: 'Keep going quietly' }]} />
        </SettingRow>
      </Group>
      <Group title="Problem timer" icon="hourglass">
        <SettingRow label="Default length per problem" hint="The countdown starts from this for every problem">
          <Stepper label="default length per problem" value={c.problemMin} min={5} max={180} step={5} format={hm} onChange={(problemMin) => onChange({ ...c, problemMin })} />
        </SettingRow>
        <SettingRow label="Adjust by difficulty" hint="Use the sheet’s pacing instead: 20 min for the easiest up to 90 min for the hardest">
          <Switch checked={c.sheetPacing} onChange={(sheetPacing) => onChange({ ...c, sheetPacing })} label="Adjust the length by difficulty" />
        </SettingRow>
        <SettingRow label="Clock shows" hint="You can still switch per problem from the top row">
          <SegmentedControl label="Default clock" value={c.clock} onChange={(clock) => onChange({ ...c, clock })} options={[{ value: 'countdown', label: 'Time left' }, { value: 'stopwatch', label: 'Time spent' }]} />
        </SettingRow>
      </Group>
    </>
  );
}

/* ---------------- Challenges ---------------- */
export const sameScope = (a: ChallengeScope, b: ChallengeScope) => a.kind === b.kind && (a.kind === 'topic' || a.level === b.level) && (a.kind === 'level' || a.topic === b.topic);
function ChallengesTab({ list, onChange, habitDays, draft }: { list: Challenge[]; onChange: (v: Challenge[]) => void; habitDays: number; draft?: ChallengeScope }) {
  const idx = useHistoryIndex();
  const [open, setOpen] = useState<string>(() => (draft ? list.find((c) => sameScope(c, draft))?.id ?? 'new' : list[0]?.id ?? 'new'));
  const current = list.find((c) => c.id === open);
  const view = current ? current.id : 'new';
  return (
    <div className={s.split}>
      <nav className={s.list} aria-label="Challenges">
        {list.map((c) => {
          const pr = progressOf(c, idx);
          const f = pr.n ? pr.done / pr.n : 0;
          return (
            <button key={c.id} type="button" className={s.listItem} aria-current={view === c.id ? 'true' : undefined} onClick={() => setOpen(c.id)} title={`${challengeTitle(c)} · ${pr.done} of ${pr.n}`}>
              <MiniRing f={f} />
              <span className={s.listName}>{challengeTitle(c)}</span>
              <span className={s.listPct}>{Math.round(f * 100)}%</span>
              {pr.left > 0 && pr.delta < 0 && <span className={s.listDot} title={`Behind by ${-pr.delta}`} />}
            </button>
          );
        })}
        <button type="button" className={s.listItem} data-new="true" aria-current={view === 'new' ? 'true' : undefined} onClick={() => setOpen('new')}>
          <Icon name="add" size={14} /><span className={s.listName}>New challenge</span>
        </button>
      </nav>
      <div className={s.pane} key={view}>
        {current ? (
          <ChallengeCard c={current} idx={idx} onRemove={() => { const rest = list.filter((x) => x.id !== current.id); onChange(rest); setOpen(rest[0]?.id ?? 'new'); }} />
        ) : (
          <NewChallenge idx={idx} habitDays={habitDays} draft={draft} onCancel={list.length ? () => setOpen(list[0].id) : undefined} onCreate={(c) => { onChange([...list, c]); setOpen(c.id); }} />
        )}
      </div>
    </div>
  );
}

function MiniRing({ f }: { f: number }) {
  const r = 5.5, c = 2 * Math.PI * r;
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" style={{ flex: 'none' }}>
      <circle cx="7" cy="7" r={r} className={s.miniTrack} />
      {f > 0 && <circle cx="7" cy="7" r={r} className={s.miniFill} strokeDasharray={`${f * c} ${c}`} transform="rotate(-90 7 7)" />}
    </svg>
  );
}

function BigRing({ f, label }: { f: number; label: string }) {
  const r = 19, c = 2 * Math.PI * r;
  return (
    <svg className={s.bigRing} width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
      <circle cx="22" cy="22" r={r} className={s.bigTrack} />
      {f > 0 && <circle cx="22" cy="22" r={r} className={s.bigFill} strokeDasharray={`${f * c} ${c}`} transform="rotate(-90 22 22)" />}
      <text x="22" y="26" textAnchor="middle" className={s.bigText}>{label}</text>
    </svg>
  );
}

function ChallengeCard({ c, idx, onRemove }: { c: Challenge; idx: ReturnType<typeof useHistoryIndex>; onRemove: () => void }) {
  const pr = progressOf(c, idx);
  const f = pr.n ? pr.done / pr.n : 0;
  const todayCell = pr.days[pr.days.length - 1];
  const dailyTarget = Math.max(1, Math.ceil(pr.perDay));
  const pace = pr.left === 0 ? { t: 'Done', tone: 'ok' } : pr.delta >= 0 ? { t: pr.delta > 0 ? `Ahead by ${pr.delta}` : 'On track', tone: 'ok' } : { t: `Behind by ${-pr.delta}`, tone: 'rose' };
  const due = parse(c.due);
  return (
    <article className={s.detail}>
      <div className={s.cardTop}>
        <BigRing f={f} label={`${Math.round(f * 100)}%`} />
        <div className={s.cardMain}>
          <div className={s.cardTitle}>{challengeTitle(c)}<span className={s.pace} data-tone={pace.tone}>{pace.t}</span></div>
          <div className={s.cardSub}>{pr.done} of {pr.n} · {pr.left} left</div>
          <div className={s.cardSub}>Due {short(due)} · {pr.daysLeft} days left</div>
        </div>
        <button type="button" className={s.iconBtn} onClick={onRemove} aria-label={`Remove challenge ${challengeTitle(c)}`} title="Remove challenge"><Icon name="trash" size={14} /></button>
      </div>
      <div className={s.cardStats}>
        <div><span>Today</span><b>{pr.perDay < 1 ? `${todayCell.solved} solved` : `${todayCell.solved} of ${dailyTarget}`}</b></div>
        <div><span>Daily target</span><b>{pr.perDay < 1 ? `${Math.round(pr.perDay * 7)} a week` : `${dailyTarget} a day`}</b></div>
        <div><span>Sessions</span><b>{pr.sessions}</b></div>
        <div><span>Time</span><b>{hm(pr.minutes)}</b></div>
      </div>
      <div className={s.daily}>
        <span className={s.dailyLabel}>Last 14 days</span>
        <span className={s.dailyCells}>
          {pr.days.map((d) => (
            <span key={d.k} className={s.dCell} data-l={d.before ? undefined : d.solved >= 3 ? 4 : d.solved === 2 ? 3 : d.solved === 1 ? 2 : d.minutes > 0 ? 1 : 0}
              data-before={d.before ? 'true' : undefined} data-today={d.k === iso(TODAY) ? 'true' : undefined}
              title={d.before ? `${short(d.d)} · before the challenge` : `${short(d.d)} · ${d.solved} solved${d.minutes ? ` · ${hm(d.minutes)}` : ''}`} />
          ))}
        </span>
      </div>
    </article>
  );
}

function NewChallenge({ idx, habitDays, draft: init, onCancel, onCreate }: { idx: ReturnType<typeof useHistoryIndex>; habitDays: number; draft?: ChallengeScope; onCancel?: () => void; onCreate: (c: Challenge) => void }) {
  const [kind, setKind] = useState<ChallengeKind>(init?.kind ?? 'topicLevel');
  const [level, setLevel] = useState<Level>((init?.level as Level) ?? 'C1');
  const [topic, setTopic] = useState(init?.topic ?? 'dp');
  const leftIn = (sc: ChallengeScope) => { const cs = scopeCodes(sc); return cs.length ? `${cs.filter((k) => !idx.firstAccept.has(k)).length} left` : 'none'; };
  const [weeks, setWeeks] = useState<'1' | '2' | '4' | '12'>('4');
  const draft: ChallengeScope = { kind, level, topic };
  const codes = scopeCodes(draft);
  const left = codes.filter((k) => !idx.firstAccept.has(k)).length;
  const practiceDays = Math.max(1, Math.round((Number(weeks) * 7 * habitDays) / 7));
  const perDay = left / practiceDays;
  const due = addDays(TODAY, Number(weeks) * 7);
  return (
    <div className={s.newPane}>
      <div className={s.cardTitle}><Icon name="target" size={14} color="var(--fg3)" />New challenge</div>
      <Field label="Goal">
        <SegmentedControl label="Challenge goal" value={kind} onChange={setKind} options={[{ value: 'level', label: 'A level' }, { value: 'topic', label: 'A topic' }, { value: 'topicLevel', label: 'Topic in a level' }]} />
      </Field>
      {kind !== 'topic' && (
        <Field label="Level">
          <Select label="Level" value={level} onChange={setLevel} width={200} options={LEVELS.map((l) => ({ value: l, label: `Level ${l}`, meta: leftIn(kind === 'level' ? { kind: 'level', level: l } : { kind: 'topicLevel', level: l, topic }) }))} />
        </Field>
      )}
      {kind !== 'level' && (
        <Field label="Topic">
          <Select label="Topic" value={topic} onChange={setTopic} width={200} options={TOPICS.map(([k, n]) => { const m = leftIn(kind === 'topic' ? { kind: 'topic', topic: k } : { kind: 'topicLevel', level, topic: k }); return { value: k, label: n, meta: m, disabled: m === 'none' }; })} />
        </Field>
      )}
      <Field label="Finish within" hint={`Due ${short(due)}`}>
        <SegmentedControl label="Finish within" value={weeks} onChange={setWeeks} options={[{ value: '1', label: '1 week' }, { value: '2', label: '2 weeks' }, { value: '4', label: '1 month' }, { value: '12', label: '3 months' }]} />
      </Field>
      <div className={s.preview}>
        {codes.length === 0 ? <>The sheet has no {topicName(topic)} problems in {level}. Pick another level or topic.</>
          : left === 0 ? <>You’ve already finished all {codes.length} problems here.</>
          : <><b>{challengeTitle(draft)}</b>: {left} of {codes.length} left. On your {habitDays} practice days a week that’s about <b>{perDay < 1 ? `${Math.max(1, Math.round(perDay * habitDays))} a week` : `${Math.ceil(perDay)} a day`}</b>.</>}
      </div>
      <div className={s.actions}>
        {onCancel && <button type="button" className={s.ghostBtn} onClick={onCancel}>Cancel</button>}
        <button type="button" className={s.primaryBtn} disabled={codes.length === 0 || left === 0}
          onClick={() => onCreate({ id: `c${Date.now()}`, kind, level: kind === 'topic' ? undefined : level, topic: kind === 'level' ? undefined : topic, start: iso(TODAY), due: iso(due) })}>Start challenge</button>
      </div>
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className={s.field} role="group" aria-label={label}>
      <span className={s.fieldLabel}>{label}{hint && <em>{hint}</em>}</span>
      {children}
    </div>
  );
}

/* ---------------- Appearance ---------------- */
const SWATCH: Record<ProblemsPalette, string> = { sky: '#4d8bcf', green: '#4aa974', teal: '#3f9e94', indigo: '#716ccc', amber: '#cf9a3e' };
function AppearanceTab({ palette, onPalette, theme, onTheme }: { palette: ProblemsPalette; onPalette: (v: ProblemsPalette) => void; theme: 'light' | 'dark'; onTheme: (t: 'light' | 'dark') => void }) {
  return (
    <Group title="Appearance" icon="paint">
      <SettingRow label="Theme"><SegmentedControl label="Theme" value={theme} onChange={onTheme} options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} /></SettingRow>
      <SettingRow label="Problems colour" hint="History always stays Sky, so the two blocks look different">
        <span className={s.swatches} role="radiogroup" aria-label="Problems colour">
          {(['teal', 'green', 'indigo', 'amber', 'sky'] as ProblemsPalette[]).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={palette === k} onClick={() => onPalette(k)} title={k[0].toUpperCase() + k.slice(1)} aria-label={k}>
              <i style={{ background: SWATCH[k] }} />
            </button>
          ))}
        </span>
      </SettingRow>
    </Group>
  );
}
