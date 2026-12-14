import { useEffect, useState, type ReactNode } from 'react';
import {
  ActionsCard, ActivityGrid, ActivityLegend, AttemptStatus, Button, Chip, CurriculumGrid, CurriculumLegend,
  Divider, Dot, ExpandToggle, Flyout, Icon, IconButton, LevelRing, ListRow, Popover, ProblemActions, ProblemTitle,
  ProgressBar, RingButton, SectionCaption, SegmentedControl, SessionTimer, SettingRow, Stepper, Switch, Tag, TaskbarMock,
  Tick, TimeDisplay, TimerRing, Tooltip, type ActivityLevel, type AttemptStatusKind, type CurriculumState, type ThemeName,
} from '../design-system';
import { levelTotals, sampleProblems } from '../data/sample';
import g from './gallery.module.css';

/* deterministic pseudo-random for sample grids */
function rng(seed: number) {
  let x = seed;
  return () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648);
}

function Section({ id, title, intro, children }: { id: string; title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className={g.section}>
      <header>
        <h2>{title}</h2>
        {intro && <p>{intro}</p>}
      </header>
      {children}
    </section>
  );
}

function Spec({ label, note, children }: { label: string; note?: string; children: ReactNode }) {
  return (
    <div className={g.spec}>
      <div className={g.specStage}>{children}</div>
      <div className={g.specLabel}>
        <span>{label}</span>
        {note && <em>{note}</em>}
      </div>
    </div>
  );
}

const swatches: [string, string, string][] = [
  ['card', 'Card surface', 'M'], ['sub', 'Inset surface', 'M'], ['hover', 'Hover', 'M'], ['pressed', 'Pressed', 'D'],
  ['line', 'Hairline', 'M'], ['line2', 'Row divider', 'M'], ['track', 'Track / empty', 'M'], ['btn-border', 'Control border', 'M'],
  ['fg1', 'Text 1', 'M'], ['fg2', 'Text 2', 'M'], ['fg3', 'Text 3', 'M'], ['faint', 'Faint', 'M'],
  ['acc', 'Accent — now / active', 'M'], ['acc-bg', 'Accent bg', 'M'], ['ok-fg', 'Accepted', 'M'], ['ok-bg', 'Accepted bg', 'M'],
  ['rose', 'Attention', 'M'], ['rose-bg', 'Attention bg', 'M'], ['live', 'Tracking dot', 'M'],
];

export function Gallery() {
  const [theme, setTheme] = useState<ThemeName>(() => (new URLSearchParams(location.search).get('theme') as ThemeName) || (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'));
  useEffect(() => { document.documentElement.dataset.theme = theme; document.body.style.background = 'var(--canvas)'; }, [theme]);

  // live demo state
  const [demoState, setDemoState] = useState<'ready' | 'running' | 'paused' | 'accepted'>('ready');
  const [demoElapsed, setDemoElapsed] = useState(0);
  const [session, setSession] = useState(3725);
  useEffect(() => {
    if (demoState !== 'running') return;
    const t = setInterval(() => { setDemoElapsed((e) => e + 1); setSession((x) => x + 1); }, 1000);
    return () => clearInterval(t);
  }, [demoState]);

  const [seg, setSeg] = useState<'week' | 'month' | 'year'>('month');
  const [sw1, setSw1] = useState(true);
  const [sw2, setSw2] = useState(false);
  const [target, setTarget] = useState(3);
  const [chip, setChip] = useState<string | null>('defer');
  const [expanded, setExpanded] = useState(false);
  const [lvl, setLvl] = useState('C1');

  const r = rng(7);
  const days = Array.from({ length: 26 * 7 }, (_, i): { level: ActivityLevel; label: string } => {
    if (i === 26 * 7 - 4) return { level: 'today', label: 'Today — nothing recorded yet' };
    if (i > 26 * 7 - 4) return { level: 'future', label: 'Future' };
    const v = r();
    const level = (v < 0.3 ? 0 : v < 0.5 ? 1 : v < 0.72 ? 2 : v < 0.9 ? 3 : 4) as ActivityLevel;
    const n = level as number;
    return { level, label: n === 0 ? 'No practice' : `${n} problem${n > 1 ? 's' : ''} accepted` };
  });
  const r2 = rng(3);
  const cells = Array.from({ length: 162 }, (_, i): { state: CurriculumState; dim?: boolean } => {
    if (i === 47) return { state: 'current' };
    if (i > 47) return { state: 'untouched', dim: i > 120 };
    const v = r2();
    return { state: v < 0.72 ? 'accepted' : v < 0.84 ? 'assisted' : v < 0.93 ? 'deferred' : 'attempted' };
  });

  const P = sampleProblems;

  return (
    <div className={`ds-root ${g.page}`}>
      <header className={g.top}>
        <div>
          <span className={g.eyebrow}>DSA Tracker · Stage 1</span>
          <h1>Design system components</h1>
          <p>Built on Mawaqeet’s final tokens — one Sky accent that always means “now”, hairlines over boxes, quiet text actions. Previewed with real rows from the Junior Training Sheet.</p>
        </div>
        <SegmentedControl label="Theme" value={theme} onChange={setTheme} options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} />
      </header>

      <nav className={g.nav}>
        {[['foundations', 'Foundations'], ['controls', 'Controls'], ['surfaces', 'Surfaces & rows'], ['timer', 'Timer'], ['problem', 'Problem parts'], ['card', 'Actions Card'], ['progress', 'Progress']].map(([id, l]) => (
          <a key={id} href={`#${id}`}>{l}</a>
        ))}
      </nav>

      {/* ---------------------------------------------------------- */}
      <Section id="foundations" title="Foundations" intro={<>Tags: <b>M</b> verbatim from Mawaqeet · <b>D</b> derived for a state Mawaqeet never needed (review) · aliases for DSA meaning point at existing tokens, no new hues.</>}>
        <div className={g.swatches}>
          {swatches.map(([k, l, t]) => (
            <div key={k} className={g.swatch}>
              <span style={{ background: `var(--${k})` }} />
              <div><b>{l}</b><code>--{k}</code></div>
              <i data-t={t}>{t}</i>
            </div>
          ))}
        </div>
        <div className={g.row} style={{ alignItems: 'flex-start', gap: 40 }}>
          <div className={g.stack}>
            <SectionCaption>Intensity ramp (Mawaqeet recording scale, reversed)</SectionCaption>
            <div style={{ display: 'flex', gap: 4 }}>{[0, 1, 2, 3, 4].map((i) => <span key={i} style={{ width: 36, height: 24, borderRadius: 4, background: `var(--ramp-${i})` }} />)}</div>
            <SectionCaption>Radius</SectionCaption>
            <div style={{ display: 'flex', gap: 10, alignItems: 'end' }}>
              {[['12', 'card'], ['10', 'inset'], ['8', 'row'], ['6', 'icon btn'], ['3', 'cell']].map(([v, l]) => (
                <div key={v} style={{ textAlign: 'center', fontSize: 11, color: 'var(--fg3)' }}>
                  <div style={{ width: 44, height: 44, border: '1px solid var(--btn-border)', borderRadius: Number(v), background: 'var(--card)' }} />
                  {v} · {l}
                </div>
              ))}
            </div>
            <SectionCaption>Spacing steps</SectionCaption>
            <div style={{ display: 'flex', gap: 6, alignItems: 'end' }}>
              {[2, 4, 6, 8, 10, 12, 14, 16, 20, 28, 32].map((v) => (
                <div key={v} style={{ textAlign: 'center', fontSize: 10, color: 'var(--fg3)' }}>
                  <div style={{ width: v, height: v, background: 'var(--acc-bg)', boxShadow: 'inset 0 0 0 1px var(--acc)', margin: '0 auto 4px' }} />{v}
                </div>
              ))}
            </div>
          </div>
          <div className={g.stack} style={{ flex: 1 }}>
            <SectionCaption>Type — IBM Plex Sans Arabic (UI) · IBM Plex Sans 300 (digits)</SectionCaption>
            <div className={g.type}>
              <span style={{ font: '300 56px/72px var(--font-digits)', fontVariantNumeric: 'tabular-nums' }}>24:08</span><code>56/72 · 300 · display</code>
              <span style={{ fontSize: 16, lineHeight: '22px', fontWeight: 600 }}>Training overview</span><code>16 · 600 · view title</code>
              <span style={{ fontSize: 14, lineHeight: '22px', fontWeight: 600 }}>Drazil and Factorial</span><code>14/22 · 600 · problem title</code>
              <span style={{ fontSize: 14, lineHeight: '22px' }}>Body text for rows and settings</span><code>14/22 · 400 · body</code>
              <span style={{ fontSize: 13, lineHeight: '20px' }}>Secondary rows, menu items</span><code>13/20 · body small</code>
              <span style={{ fontSize: 12, lineHeight: '16px', color: 'var(--fg3)' }}>C1 · 4/10 · greedy · Codeforces</span><code>12/16 · subtitle, status</code>
              <span style={{ fontSize: 11, lineHeight: '16px', color: 'var(--fg3)' }}>Captions, legends, tags</span><code>11/16 · caption</code>
            </div>
          </div>
        </div>
      </Section>

      {/* ---------------------------------------------------------- */}
      <Section id="controls" title="Controls" intro="Mawaqeet’s control set. Hover any control; Tab through for the focus ring (2px outer + 1px inner, from Mawaqeet’s Fluent foundation).">
        <div className={g.specs}>
          <Spec label="IconButton" note="rest · on · ok-on · outline · disabled">
            <IconButton icon="settings" label="Settings" size={30} />
            <IconButton icon="alertOn" label="Reminder on" on />
            <IconButton icon="checkCircleFilled" label="Accepted" on tone="ok" iconSize={18} />
            <IconButton icon="play" label="Play" round outline size={26} iconSize={12} />
            <IconButton icon="video" label="No video" disabled />
          </Spec>
          <Spec label="Button" note="text · accent · subtle · outline · danger">
            <Button variant="text">History</Button>
            <Button variant="accent">Start practice</Button>
            <Button variant="subtle" icon="defer">Defer</Button>
            <Button variant="outline">Change plan</Button>
            <Button variant="danger">Reset progress</Button>
          </Spec>
          <Spec label="SegmentedControl">
            <SegmentedControl label="Range" value={seg} onChange={setSeg} options={[{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }, { value: 'year', label: 'Year' }]} />
          </Spec>
          <Spec label="Switch" note="on · off · disabled">
            <Switch checked={sw1} onChange={setSw1} label="Countdown" />
            <Switch checked={sw2} onChange={setSw2} label="Blind practice" />
            <Switch checked={false} onChange={() => {}} label="Unavailable" disabled />
          </Spec>
          <Spec label="Stepper" note="daily target">
            <Stepper label="Daily target" value={target} onChange={setTarget} min={1} max={20} format={(v) => `${v} / day`} />
          </Spec>
          <Spec label="Chip" note="choice chips — e.g. ending an attempt">
            {[['pause', 'Pause', 'acc'], ['defer', 'Defer', 'acc'], ['ok', 'Accepted', 'ok'], ['skip', 'Skip', 'attention']].map(([k, l, t]) => (
              <Chip key={k} selected={chip === k} tone={t as 'acc'} onClick={() => setChip(k)}>{l}</Chip>
            ))}
          </Spec>
          <Spec label="Tick" note="todo · next · done · optional">
            <Tick /><Tick state="next" /><Tick state="done" /><Tick state="optional" />
          </Spec>
          <Spec label="Dot" note="accent · tracking (pulse) · attention · pending · outline">
            <Dot /><Dot color="var(--live)" pulse /><Dot color="var(--rose)" /><Dot variant="pending" /><Dot variant="outline" />
          </Spec>
          <Spec label="ExpandToggle" note="top edge of the flyout">
            <ExpandToggle expanded={expanded} onToggle={() => setExpanded((e) => !e)} />
          </Spec>
          <Spec label="RingButton" note="Mawaqeet Manhaj ring → daily target">
            <RingButton value={0} label="0 of 3 today" center="0" />
            <RingButton value={2 / 3} label="2 of 3 today" center="2" />
            <RingButton value={1} label="Daily target reached" color="var(--ok-fg)" center={<Icon name="check12" size={10} color="var(--ok-fg)" />} />
          </Spec>
          <Spec label="Tooltip">
            <Tooltip content="Opens on Codeforces — does not start the timer" open><Button variant="subtle" icon="open">Open link</Button></Tooltip>
          </Spec>
          <Spec label="Tag" note="neutral · acc · ok · attention · outline">
            <Tag>greedy</Tag><Tag tone="acc">C1</Tag><Tag tone="ok" icon="check12">AC</Tag><Tag tone="attention">WA ×2</Tag><Tag tone="outline">Knowledge</Tag>
          </Spec>
        </div>
      </Section>

      {/* ---------------------------------------------------------- */}
      <Section id="surfaces" title="Surfaces & rows" intro="Flyout card, popover, inset panel, list rows (Mawaqeet prayer row → problem row) and settings rows.">
        <div className={g.row} style={{ alignItems: 'flex-start', gap: 28 }}>
          <div style={{ width: 300 }}>
            <SectionCaption>ListRow — today’s sequence</SectionCaption>
            <ListRow state="done" leading={<Tick state="done" />} label="Fox Dividing Cheese" trailing="18 min" />
            <ListRow state="past" leading={<Icon name="defer" size={14} />} label="The Child and Set" trailing="25 min" />
            <ListRow state="current" leading={<Dot color="var(--live)" pulse />} label="Drazil and Factorial" trailing="12:04" />
            <ListRow leading={<Tick />} label="Lucky Permutation Triple" trailing="4/10" />
            <ListRow dense leading={<Icon name="lesson" size={14} color="var(--acc)" />} label="Watch · Number Theory – Primes" trailing="lesson" />
          </div>
          <div style={{ width: 300 }}>
            <SectionCaption>SettingRow</SectionCaption>
            <SettingRow label="Daily target"><Stepper label="Daily target" value={target} onChange={setTarget} min={1} max={20} /></SettingRow>
            <SettingRow label="Countdown" hint="Default 2 h — the sheet’s own limit"><Switch checked={sw1} onChange={setSw1} label="Countdown" /></SettingRow>
            <SettingRow label="Practice mode"><SegmentedControl label="Mode" value="structured" onChange={() => {}} options={[{ value: 'structured', label: 'Structured' }, { value: 'topic', label: 'Topic' }]} /></SettingRow>
          </div>
          <Popover style={{ width: 300 }} aria-label="Video solution">
            <span style={{ fontSize: 14, fontWeight: 600 }}>Video solution</span>
            <span style={{ fontSize: 13, lineHeight: '20px', color: 'var(--fg2)' }}>Opening it records that help was used for this attempt. It won’t mark the problem as solved.</span>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}><Button variant="subtle">Cancel</Button><Button variant="text" icon="video">Open video</Button></div>
          </Popover>
        </div>
      </Section>

      {/* ---------------------------------------------------------- */}
      <Section id="timer" title="Timer" intro="The circular timer is the Start control. Hover a running timer to see the pause glyph. Countdown depletes; overtime turns the ring to attention but never ends the attempt.">
        <div className={g.timerRow}>
          {([
            ['ready', 0, undefined, 'Ready'],
            ['starting', 0, undefined, 'Starting'],
            ['running', 724, undefined, 'Stopwatch'],
            ['running', 1460, 2400, 'Countdown'],
            ['paused', 1460, 2400, 'Paused'],
            ['overtime', 2950, 2400, 'Overtime'],
            ['accepted', 2104, undefined, 'Accepted'],
            ['lesson', 0, undefined, 'Lesson'],
          ] as const).map(([st, el, tg, l], i) => (
            <div key={i} className={g.timerCell}>
              <TimerRing state={st} elapsed={el} target={tg} />
              <span>{l}</span>
            </div>
          ))}
        </div>
        <div className={g.row} style={{ gap: 32, alignItems: 'center' }}>
          <div className={g.timerCell}><TimerRing state="running" elapsed={3912} size={44} /><span>44 px · 1 h+</span></div>
          <div className={g.timerCell}><TimerRing state="running" elapsed={1460} target={2400} size={80} /><span>80 px</span></div>
          <div className={g.timerCell} style={{ alignItems: 'flex-start' }}><TimeDisplay seconds={1460} /><span>TimeDisplay · expanded views</span></div>
        </div>
      </Section>

      {/* ---------------------------------------------------------- */}
      <Section id="problem" title="Problem parts" intro="Title block, action cluster, attempt status and session timer — the pieces of the Actions Card.">
        <div className={g.stack} style={{ gap: 16, maxWidth: 560 }}>
          <SectionCaption>ProblemTitle — normal · sheet role · blind · missing topic data</SectionCaption>
          <ProblemTitle problem={P[0]} />
          <ProblemTitle problem={P[1]} />
          <ProblemTitle problem={P[0]} blind />
          <ProblemTitle problem={{ ...P[5], difficulty: null, tags: [] }} />
          <SectionCaption>ProblemActions — default · accepted · no video · at start of list</SectionCaption>
          <div className={g.row}><ProblemActions hasVideo /><ProblemActions hasVideo accepted /><ProblemActions /><ProblemActions hasVideo canPrev={false} /></div>
          <SectionCaption>AttemptStatus · SessionTimer</SectionCaption>
          {([
            ['ready', {}], ['opening', {}], ['open-failed', { action: <Button variant="text">Copy link</Button> }], ['solving', { attempt: 2 }], ['paused', {}],
            ['overtime', { overBy: 720 }], ['verdict', { verdict: 'Wrong answer on test 4' }], ['accepted', { elapsed: 2104, action: <Button variant="text" icon="undo">Undo</Button> }],
            ['deferred', { elapsed: 1500 }], ['lesson', {}],
          ] as [AttemptStatusKind, object][]).map(([k, extra]) => (
            <div key={k} className={g.statusLine}>
              <AttemptStatus kind={k} {...extra} />
              <SessionTimer seconds={4380} running={k !== 'paused'} />
            </div>
          ))}
        </div>
      </Section>

      {/* ---------------------------------------------------------- */}
      <Section id="card" title="Actions Card" intro="Composition check of the agreed structure (§13.2). The first card is live — click the timer to start, pause, resume; ✓ accepts and stops it. Layout of the full tray comes in the app-structure stage.">
        <div className={g.cards}>
          <Flyout>
            <ActionsCard
              problem={P[0]}
              timer={{ state: demoState, elapsed: demoElapsed }}
              status={demoState === 'ready' ? { kind: 'ready' } : demoState === 'running' ? { kind: 'solving' } : demoState === 'paused' ? { kind: 'paused' } : { kind: 'accepted', elapsed: demoElapsed, action: <Button variant="text" icon="undo" onClick={() => setDemoState('paused')}>Undo</Button> }}
              sessionSeconds={session}
              sessionRunning={demoState === 'running'}
              accepted={demoState === 'accepted'}
              onTimer={() => setDemoState((s) => (s === 'running' ? 'paused' : 'running'))}
              onAccept={() => setDemoState((s) => (s === 'accepted' ? 'paused' : 'accepted'))}
            />
          </Flyout>
          <Flyout>
            <ActionsCard problem={P[1]} timer={{ state: 'running', elapsed: 1460, target: 2400 }} status={{ kind: 'verdict', verdict: 'Wrong answer on test 4' }} sessionSeconds={5210} sessionRunning />
          </Flyout>
          <Flyout>
            <ActionsCard problem={P[3]} timer={{ state: 'overtime', elapsed: 7920, target: 7200 }} status={{ kind: 'overtime', overBy: 720 }} sessionSeconds={9020} sessionRunning blind />
          </Flyout>
          <Flyout>
            <ActionsCard
              problem={P[2]}
              timer={{ state: 'lesson', elapsed: 0 }}
              status={{ kind: 'lesson' }}
              sessionSeconds={2700}
              titleOverride={
                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Number Theory – Primes</span>
                  <span style={{ fontSize: 12, lineHeight: '16px', color: 'var(--fg3)' }}>C1 · lesson video · next set: 6 problems</span>
                </div>
              }
            />
          </Flyout>
          <TaskbarMock icon="timer" pill="12:04 · Drazil and Factorial" clock="6:42 PM" date="07/12/2026" />
        </div>
      </Section>

      {/* ---------------------------------------------------------- */}
      <Section id="progress" title="Progress" intro="Two grids that must never be confused: the activity grid is calendar time (intensity ramp); the curriculum grid is problem space (shape + colour per state).">
        <div className={g.stack} style={{ gap: 12 }}>
          <SectionCaption>Activity grid — last 26 weeks</SectionCaption>
          <ActivityGrid days={days} label="Practice activity, last 26 weeks" />
          <ActivityLegend />
          <Divider weak />
          <SectionCaption>Compact activity strip (collapsed tray candidate, 8 px cells)</SectionCaption>
          <ActivityGrid days={days.slice(-12 * 7)} cellSize={8} label="Practice activity, last 12 weeks" />
          <Divider weak />
          <SectionCaption>Level rings</SectionCaption>
          <div className={g.row} style={{ gap: 4 }}>
            {(Object.keys(levelTotals) as (keyof typeof levelTotals)[]).map((id, i) => {
              const done = [205, 177, 98, 0, 0, 0, 0][i];
              const assisted = [0, 0, 17, 0, 0, 0, 0][i];
              return <LevelRing key={id} id={id} total={levelTotals[id]} done={done} assisted={assisted} current={id === 'C1'} selected={lvl === id} onSelect={() => setLvl(id)} />;
            })}
          </div>
          <Divider weak />
          <SectionCaption>Curriculum grid — level C1, 162 problems (faded = optional sets)</SectionCaption>
          <CurriculumGrid cells={cells} columns={27} label="Level C1 problems" />
          <CurriculumLegend states={['accepted', 'assisted', 'attempted', 'deferred', 'current', 'untouched']} />
          <Divider weak />
          <SectionCaption>Topic rows</SectionCaption>
          <div style={{ width: 360 }}>
            {[['Greedy', 0.62, 0.08, '42 / 62'], ['Number theory', 0.35, 0.05, '18 / 50'], ['DP — counting', 0, 0, '0 / 9']].map(([n, a, b, t]) => (
              <ListRow key={n as string} label={n} meta={<span style={{ width: 120, display: 'flex' }}><ProgressBar label={`${t} accepted`} segments={[{ value: a as number, color: 'var(--acc)' }, { value: b as number, color: 'var(--ramp-2)' }]} /></span>} trailing={<span style={{ fontSize: 12, color: 'var(--fg3)' }}>{t}</span>} />
            ))}
          </div>
        </div>
      </Section>
    </div>
  );
}
