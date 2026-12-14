import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon, SessionTimer, Tag, TimeReadout, TimerRing } from '../design-system';
import { ProblemTitle } from '../design-system/domain/problem';
import { MoreMenu, StatusLine, clockInfo, timerStateOf, type CardModel } from './parts';
import v from './v3.module.css';

/* ================================================================== */
/* Options under review                                               */
/* ================================================================== */
export type ClockPlace = 'right' | 'column';
export type NavStyle = 'segmented' | 'outlined' | 'labelled' | 'round';

export const clockOptions: { value: ClockPlace; label: string; note: string }[] = [
  { value: 'right', label: 'B · Right of title', note: 'The clock sits at the right end of the problem row, in the same 56 px light display type it had on its own line. Title on the left, time on the right, all in one row.' },
  { value: 'column', label: 'C · Left column', note: 'The clock gets its own column on the left with no dividing line, and a wide gap before the ring and title. It reads as two groups: time, then problem.' },
];

export const navOptions: { value: NavStyle; label: string; note: string }[] = [
  { value: 'segmented', label: '1 · Segmented', note: 'From round 3: ‹ 2 of 3 ● ○ ○ › inside Mawaqeet’s segmented-control shell. › fills blue after you accept.' },
  { value: 'outlined', label: '2 · Outlined', note: 'From round 3: two bordered square buttons around “2 of 3 ● ○ ○”. › gets a blue border after you accept.' },
  { value: 'labelled', label: '3 · Labelled', note: 'From round 3: “‹ Prev” and “Next ›” text buttons around the count. Next becomes a blue pill after you accept.' },
  { value: 'round', label: '4 · Round + dots', note: 'From round 4: round ‹ › buttons around plain filled and empty dots, no text. The quietest. › fills blue after you accept.' },
];

const accepted = (m: CardModel) => m.cur.phase === 'accepted';

/* ================================================================== */
/* Shared pieces                                                      */
/* ================================================================== */
function RingWithBadge({ m }: { m: CardModel }) {
  const on = accepted(m);
  const label = on ? 'Accepted — click to undo' : 'Mark accepted';
  return (
    <span className={v.ringWrap}>
      {on ? <span className={v.doneRing} aria-hidden="true" /> : <TimerRing display="icon" state={timerStateOf(m)} elapsed={m.cur.elapsed} target={m.target} size={40} onActivate={m.onTimer} />}
      <button type="button" className={v.acceptBadge} aria-pressed={on} onClick={m.onAccept} aria-label={label} title={label}><Icon name="check12" size={10} /></button>
    </span>
  );
}

/** Clock + caption. The caption doubles as the countdown ⇄ stopwatch switch. */
/* ------------------------------------------------------------------ */
/* Sub-second part of the clock (options)                              */
/* ------------------------------------------------------------------ */
export type ClockWeight = '300' | '260' | '230' | '200' | '200soft';
export const weightOptions: { value: ClockWeight; label: string; weight: number; soft?: boolean; note: string }[] = [
  { value: '300', label: '300 · Light', weight: 300, note: 'Current. Clear at a glance, even from the corner of your eye.' },
  { value: '260', label: '260', weight: 260, note: 'A touch lighter. Still crisp on 100 % scaling, and feels a little more refined.' },
  { value: '230', label: '230', weight: 230, note: 'Noticeably lighter and airier. Strokes get thin on low-DPI screens, but it holds up at 56 px.' },
  { value: '200', label: '200 · ExtraLight', weight: 200, note: 'Manrope’s lightest. Very elegant and quiet; the thinnest strokes may shimmer on a plain 1080p display.' },
  { value: '200soft', label: '200 + softer ink', weight: 200, soft: true, note: 'ExtraLight in the secondary text colour instead of full black/white. The lightest feel overall. Less contrast, so the clock steps back further.' },
];

export type TitleSize = '14' | '15' | '16' | '17' | '18' | '16m';
export const titleOptions: { value: TitleSize; label: string; size: number; lh: number; weight: number; note: string }[] = [
  { value: '14', label: '14 · current', size: 14, lh: 22, weight: 600, note: 'Current size, the same as body text. Compact, but it doesn’t lead the row.' },
  { value: '15', label: '15', size: 15, lh: 22, weight: 600, note: 'One step up. Clearly a title, with almost no extra room needed.' },
  { value: '16', label: '16', size: 16, lh: 22, weight: 600, note: 'Mawaqeet’s “view title” size. Reads first at a glance, and long names still fit about 30 characters.' },
  { value: '17', label: '17', size: 17, lh: 24, weight: 600, note: 'Prominent. It starts to compete with the clock; long titles truncate sooner.' },
  { value: '18', label: '18', size: 18, lh: 24, weight: 600, note: 'The largest. Very strong hierarchy, best if problem names matter more than the time.' },
  { value: '16m', label: '16 · medium', size: 16, lh: 22, weight: 500, note: '16 px at medium weight instead of semibold. Bigger, but calmer: it sits nicely beside the light clock.' },
];

export type SubSecond = 'hundredths' | 'tenths' | 'raised' | 'sweep';
export const subOptions: { value: SubSecond; label: string; example: string; note: string }[] = [
  { value: 'hundredths', label: 'A · Hundredths', example: '39:58.47', note: 'Two small, dim digits after the seconds, on the same baseline. The fastest movement and the strongest “time is flying” feeling.' },
  { value: 'tenths', label: 'B · Tenths', example: '39:58.4', note: 'One small digit, changing 10 times a second. Still lively, about half as busy as A.' },
  { value: 'raised', label: 'C · Raised', example: '39:58⁴⁷', note: 'Hundredths set small and high, like an exponent. It sits apart from the main time, so the minutes and seconds read first.' },
  { value: 'sweep', label: 'D · Sweep line', example: '39:58 + ▁▁▁', note: 'No extra digits: a thin line under the clock fills every second, then starts again. Motion without numbers, the calmest of the four.' },
];

/** Fraction of the current second, driven by animation frames while running. */
function useSubSecond(running: boolean, tick: number, hz: number) {
  const [frac, setFrac] = useState(0);
  const last = useRef(performance.now());
  useEffect(() => { last.current = performance.now(); setFrac(0); }, [tick]);
  useEffect(() => {
    if (!running) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0, prev = -1;
    const loop = () => {
      const f = Math.min(0.999, (performance.now() - last.current) / 1000);
      const q = Math.floor(f * hz);
      if (q !== prev) { prev = q; setFrac(f); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [running, hz]);
  return running ? frac : 0;
}

function SubSecondPart({ m, style, size, countdown, tone }: { m: CardModel; style: SubSecond; size: number; countdown: boolean; tone: string }) {
  const running = m.cur.phase === 'solving';
  const hz = style === 'tenths' ? 10 : style === 'sweep' ? 60 : 100;
  const frac = useSubSecond(running, m.cur.elapsed, hz);
  // Countdown counts down inside the second (99 → 00); stopwatch and overtime count up.
  const over = m.target != null && m.cur.elapsed > m.target;
  const down = countdown && !over && m.cur.phase !== 'accepted';
  const f = running ? (down ? 1 - frac : frac) : 0;
  const color = tone === 'attention' ? 'var(--rose)' : tone === 'ok' ? 'var(--ok-fg)' : 'var(--faint)';
  if (style === 'sweep') {
    return <span className={v.sweep} aria-hidden="true"><span style={{ transform: `scaleX(${running ? frac : 0})`, background: tone === 'attention' ? 'var(--rose)' : 'var(--ramp-2)' }} /></span>;
  }
  const digits = style === 'tenths' ? String(Math.min(9, Math.floor(f * 10))) : String(Math.min(99, Math.floor(f * 100))).padStart(2, '0');
  return (
    <span className={style === 'raised' ? v.subRaised : v.subInline} style={{ fontSize: Math.round(size * (style === 'raised' ? 0.3 : 0.36)), color }} aria-hidden="true">
      {style === 'raised' ? '' : '.'}{digits}
    </span>
  );
}

function Clock({ m, size, onToggleMode, stacked, showCaption = false, sub = 'hundredths', lead }: { m: CardModel; size: number; onToggleMode: () => void; stacked?: boolean; showCaption?: boolean; sub?: SubSecond; lead?: ReactNode }) {
  const c = clockInfo(m);
  const next = c.countdown ? 'stopwatch' : 'countdown';
  const capColor = c.tone === 'attention' ? 'var(--rose)' : c.tone === 'ok' ? 'var(--ok-fg)' : 'var(--fg3)';
  const cap = m.cur.phase !== 'accepted'
    ? <button type="button" className={v.capSwitch} style={{ color: capColor }} onClick={onToggleMode} title={`Switch to ${next}`} aria-label={`${c.caption}. Switch to ${next}`}>{c.caption}<Icon name="swap" size={12} /></button>
    : <span className={v.cap} style={{ color: capColor }}>{c.caption}</span>;
  return (
    <span className={stacked ? v.clockStacked : v.clockInline} title={`${c.countdown ? 'Countdown' : 'Stopwatch'} · ${c.caption}`}>
      <span className={v.clockDigits}>
        {lead}
        <TimeReadout seconds={c.value} tone={c.tone} size={size} />
        <SubSecondPart m={m} style={sub} size={size} countdown={c.countdown} tone={c.tone} />
      </span>
      {showCaption && cap}
    </span>
  );
}

/**
 * Slide/fade between problems so the change is visible, not magic:
 * the old problem slides out toward the side you're leaving, the new one slides in from the other.
 */
function ProblemSwap({ k, children }: { k: number; children: ReactNode }) {
  const [prev, setPrev] = useState<{ key: number; node: ReactNode; dir: 1 | -1 } | null>(null);
  const last = useRef<{ key: number; node: ReactNode }>({ key: k, node: children });
  const [dir, setDir] = useState<1 | -1>(1);
  if (last.current.key !== k) {
    const d: 1 | -1 = k > last.current.key ? 1 : -1;
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!reduce) setPrev({ key: last.current.key, node: last.current.node, dir: d });
    setDir(d);
    last.current = { key: k, node: children };
  } else {
    last.current.node = children;
  }
  useEffect(() => {
    if (!prev) return;
    const t = window.setTimeout(() => setPrev(null), 340);
    return () => window.clearTimeout(t);
  }, [prev]);
  return (
    <div className={v.swap}>
      {prev && (
        <div key={`out-${prev.key}`} className={v.swapOut} data-dir={prev.dir} aria-hidden="true" {...{ inert: '' }}>{prev.node}</div>
      )}
      <div key={`in-${k}`} className={prev ? v.swapIn : undefined} data-dir={dir}>{children}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Solving-phase recorder (manual, optional) — options                  */
/* ------------------------------------------------------------------ */
export type PhaseUI = 'bar' | 'top' | 'cycle' | 'menu';
export const phaseOptions: { value: PhaseUI; label: string; note: string }[] = [
  { value: 'bar', label: 'A · Bottom bar', note: 'Four small icons (Read · Think · Code · Debug) in the bottom line next to the red dot while you solve. The current one is softly highlighted. One click to switch, always in the same place, and away from the problem itself.' },
  { value: 'top', label: 'B · Top row', note: 'The same four icons in the empty left side of the top row, next to the tray controls. Out of the way of the title and clock; a little further from the timer.' },
  { value: 'cycle', label: 'C · One cycling button', note: 'A single icon on the clock line (next to ↺) showing the current phase. Each click moves to the next: Read → Think → Code → Debug. The smallest footprint, but going back takes extra clicks.' },
  { value: 'menu', label: 'D · Indicator + picker', note: 'The bottom line just says “Solving · 💡 Thinking”. Click it to open a tiny four-icon picker. Nothing to look at until you want to change phase.' },
];
const PHASES: { key: 'read' | 'think' | 'code' | 'debug'; label: string; icon: 'lesson' | 'hint' | 'code' | 'bug' }[] = [
  { key: 'read', label: 'Reading', icon: 'lesson' },
  { key: 'think', label: 'Thinking', icon: 'hint' },
  { key: 'code', label: 'Coding', icon: 'code' },
  { key: 'debug', label: 'Debugging', icon: 'bug' },
];
const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

export type PhaseSize = '24' | '26' | '28' | '30' | '32';
export const phaseSizeOptions: { value: PhaseSize; label: string; circle: number; icon: number; note: string }[] = [
  { value: '24', label: '24 · 12', circle: 24, icon: 12, note: 'Current: the same as the camera circle. Very quiet, but the icons are small.' },
  { value: '26', label: '26 · 14', circle: 26, icon: 14, note: 'A notch up. Icons read clearly; the circles still sit lightly in the bar.' },
  { value: '28', label: '28 · 16', circle: 28, icon: 16, note: 'Standard 16 px icons, like the rest of the app’s buttons. Easy to hit while you focus on the problem.' },
  { value: '30', label: '30 · 16', circle: 30, icon: 16, note: '16 px icons with more breathing room inside the ring. Softer look, a bigger target.' },
  { value: '32', label: '32 · 18', circle: 32, icon: 18, note: 'The largest. Very easy to click without looking, but the bar becomes a little taller and busier.' },
];

function PhaseIcons({ m, size = '26' }: { m: CardModel; size?: PhaseSize }) {
  const o = phaseSizeOptions.find((x) => x.value === size)!;
  const cur = m.cur.ph;
  return (
    <span className={v.phases} role="radiogroup" aria-label="Solving phase">
      {PHASES.map((p) => (
        <button key={p.key} type="button" role="radio" aria-checked={cur === p.key} className={v.phaseCircle} data-ph={p.key} style={{ width: o.circle, height: o.circle }}
          onClick={() => m.onPhase?.(p.key)} title={`${p.label} · ${mmss(m.cur.pt?.[p.key] ?? 0)}`} aria-label={`${p.label}, ${mmss(m.cur.pt?.[p.key] ?? 0)}`}>
          <Icon name={p.icon} size={o.icon} />
        </button>
      ))}
    </span>
  );
}

function PhaseCycle({ m }: { m: CardModel }) {
  const i = Math.max(0, PHASES.findIndex((p) => p.key === m.cur.ph));
  const p = PHASES[i];
  const next = PHASES[(i + 1) % PHASES.length];
  return (
    <button type="button" className={v.phaseCycle} onClick={() => m.onPhase?.(next.key)} title={`${p.label} · ${mmss(m.cur.pt?.[p.key] ?? 0)} — click for ${next.label}`} aria-label={`Phase: ${p.label}. Switch to ${next.label}`}>
      <span key={p.key} className={v.modeGlyph}><Icon name={p.icon} size={14} /></span>
    </button>
  );
}

function PhaseMenu({ m }: { m: CardModel }) {
  const [open, setOpen] = useState(false);
  const p = PHASES.find((x) => x.key === m.cur.ph) ?? PHASES[0];
  return (
    <span className={v.phaseMenuWrap} onMouseLeave={() => setOpen(false)}>
      <button type="button" className={v.phaseChip} onClick={() => setOpen((o) => !o)} aria-expanded={open} title="Change solving phase">
        <Icon name={p.icon} size={12} />{p.label}
      </button>
      {open && (
        <span className={v.phasePop}>
          {PHASES.map((x) => (
            <button key={x.key} type="button" className={v.phaseBtn} aria-checked={x.key === m.cur.ph} role="radio" onClick={() => { m.onPhase?.(x.key); setOpen(false); }} title={`${x.label} · ${mmss(m.cur.pt?.[x.key] ?? 0)}`}>
              <Icon name={x.icon} size={13} />
            </button>
          ))}
        </span>
      )}
    </span>
  );
}

/** Countdown ⇄ stopwatch. The icon shows the current mode; the tooltip says what a click does. */
function ModeToggle({ countdown, disabled, onToggle }: { countdown: boolean; disabled?: boolean; onToggle: () => void }) {
  const label = countdown ? 'Countdown — switch to stopwatch' : 'Stopwatch — switch to countdown';
  return (
    <button type="button" className={v.modeToggle} onClick={onToggle} disabled={disabled} aria-label={label} title={disabled ? 'Timer mode (locked after acceptance)' : label}>
      <span key={countdown ? 'cd' : 'sw'} className={v.modeGlyph}><Icon name={countdown ? 'hourglass' : 'timer'} size={16} /></span>
    </button>
  );
}

function SessionRing({ done, target, minutes }: { done: number; target: number; minutes: number }) {
  const pct = Math.min(1, target ? done / target : 0) * 100;
  const complete = done >= target;
  const color = complete ? 'var(--ok-fg)' : 'var(--acc)';
  const label = `Session: ${done} of ${target} accepted${complete ? ' — target reached' : ''}, ${minutes} min practised`;
  return (
    <span className={v.ringTipWrap} tabIndex={0} aria-label={label}>
      <span className={v.ringBox} style={{ width: 18, height: 18 }}>
        <span className={v.miniRing} style={{ background: `conic-gradient(${color} 0 ${pct}%, var(--track) ${pct}% 100%)` }} />
      </span>
      <span role="tooltip" className={v.ringTip}>
        <b>{done} of {target} accepted</b>
        <span>{complete ? 'Today’s target reached' : `${target - done} to go for today’s target`}</span>
        <span>{minutes} min practised this session</span>
      </span>
    </span>
  );
}

/* ================================================================== */
/* Problem switcher (position only — progress lives in the ring)       */
/* ================================================================== */
function Switcher({ m, style }: { m: CardModel; style: NavStyle }) {
  const { position: p } = m;
  const states = m.itemStates ?? [];
  const nextHi = accepted(m) && m.canNext ? 'true' : undefined;
  const nextLabel = m.cur.phase === 'untouched' || accepted(m) ? 'Next problem' : 'Next problem — defers this one, time is kept';
  const dots = <span className={v.plainDots} aria-hidden="true">{states.map((st, i) => <span key={i} data-on={st === 'accepted' ? 'true' : undefined} />)}</span>;
  const count = <span className={v.count}>{p.n} of {p.of}{dots}</span>;
  const prevProps = { disabled: !m.canPrev, onClick: m.onPrev, title: 'Previous problem' };
  const nextProps = { disabled: !m.canNext, onClick: m.onNext, title: nextLabel, 'data-next': nextHi };
  if (style === 'segmented')
    return <span className={v.seg}><button type="button" className={v.segBtn} aria-label="Previous problem" {...prevProps}><Icon name="chevronLeft" size={14} /></button><span className={v.segMid}>{count}</span><button type="button" className={v.segBtn} aria-label={nextLabel} {...nextProps}><Icon name="chevronRight" size={14} /></button></span>;
  if (style === 'outlined')
    return <span className={v.outline}><button type="button" className={v.outBtn} aria-label="Previous problem" {...prevProps}><Icon name="chevronLeft" size={14} /></button><button type="button" className={v.outBtn} aria-label={nextLabel} {...nextProps}><Icon name="chevronRight" size={14} /></button></span>;
  if (style === 'labelled')
    return <span className={v.text}><button type="button" className={v.txtBtn} {...prevProps}><Icon name="chevronLeft" size={12} />Prev</button>{count}<button type="button" className={v.txtBtn} {...nextProps}>Next<Icon name="chevronRight" size={12} /></button></span>;
  return <span className={v.nav}><button type="button" className={v.navBtn} aria-label="Previous problem" {...prevProps}><Icon name="chevronLeft" size={14} /></button>{dots}<button type="button" className={v.navBtn} aria-label={nextLabel} {...nextProps}><Icon name="chevronRight" size={14} /></button></span>;
}

/* ================================================================== */
/* Card                                                               */
/* ================================================================== */
export type ClockFont = 'plex' | 'inter' | 'outfit' | 'manrope' | 'space' | 'jetbrains' | 'roboto';
export const fontOptions: { value: ClockFont; label: string; family: string; note: string }[] = [
  { value: 'plex', label: 'IBM Plex Sans', family: "'IBM Plex Sans', sans-serif", note: 'Current, and Mawaqeet’s countdown font. Even, technical, with slightly square curves. Already bundled.' },
  { value: 'inter', label: 'Inter', family: "'Inter', sans-serif", note: 'A very clear screen font with tabular digits. Neutral and modern; the colon sits nicely centred.' },
  { value: 'outfit', label: 'Outfit', family: "'Outfit', sans-serif", note: 'Geometric and round. Friendly and airy at large size; digits are proportional, so widths shift slightly while counting.' },
  { value: 'manrope', label: 'Manrope', family: "'Manrope Variable', 'Manrope', sans-serif", note: 'Semi-geometric with open shapes. Elegant and calm, and tabular, so it stays steady while ticking.' },
  { value: 'space', label: 'Space Grotesk', family: "'Space Grotesk', sans-serif", note: 'Quirky, with a slight “code” character that suits programming. More personality, a little less calm.' },
  { value: 'jetbrains', label: 'JetBrains Mono', family: "'JetBrains Mono', monospace", note: 'A coding font, monospaced. Feels at home next to an IDE, and every digit is the same width. Wider overall.' },
  { value: 'roboto', label: 'Roboto Mono', family: "'Roboto Mono', monospace", note: 'A softer monospace. Stopwatch-like and very stable; plainer than JetBrains.' },
];

export type KnowTag = 'inline' | 'outline' | 'tint' | 'icon';
export const knowTagOptions: { value: KnowTag; label: string; example: string; note: string }[] = [
  { value: 'inline', label: 'A · Inline', example: 'math · UVa · C1 · 🎓 Knowledge', note: 'Just another subtitle item in the same grey, with the cap in front. Blends in completely; the calmest.' },
  { value: 'outline', label: 'B · Outline pill', example: 'math · UVa · C1  [🎓 Knowledge]', note: 'A small outlined pill after the subtitle. Reads as a label, not as data, without adding colour.' },
  { value: 'tint', label: 'C · Tinted pill', example: 'math · UVa · C1  [🎓 Practice]', note: 'A light blue pill with the shorter word “Practice”. The most noticeable, and says plainly that this problem practises the videos.' },
  { value: 'icon', label: 'D · Icon pill', example: 'math · UVa · C1  [🎓]', note: 'Only the cap in a tiny outlined pill, with the meaning in its tooltip. The most compact; you learn it once.' },
];

export type KnowIcon = 'graduation' | 'bulbFilament' | 'bookBulb' | 'link' | 'puzzle';
export const knowOptions: { value: KnowIcon; label: string; note: string }[] = [
  { value: 'graduation', label: 'Cap', note: 'Graduation cap: reads as “learning / study material”. The most common symbol for course content.' },
  { value: 'bulbFilament', label: 'Bulb', note: 'Lightbulb: reads as “idea / concept to apply”. It suits a problem that practises a technique.' },
  { value: 'bookBulb', label: 'Book + bulb', note: 'An open book with a lightbulb: lesson plus idea. More specific, but busier at 14 px.' },
  { value: 'link', label: 'Link', note: 'A chain link: “this problem is tied to the videos before it”. Literal about the relationship, not about learning.' },
  { value: 'puzzle', label: 'Puzzle', note: 'A puzzle piece: “a building block of the topic”. Friendly, but less obvious.' },
];

function titleVars(t: TitleSize) {
  const o = titleOptions.find((x) => x.value === t)!;
  return { ['--problem-title-size' as string]: `${o.size}px`, ['--problem-title-lh' as string]: `${o.lh}px`, ['--problem-title-weight' as string]: o.weight };
}

export function CardV3({ m, place, nav, onToggleMode, knowIcon = 'graduation', clockFont = 'manrope', sub = 'hundredths', weight = '200soft', knowTag = 'outline', titleSize = '14', theme, onToggleTheme, expanded, onToggleExpand, upper, phaseUI = 'bar', phaseSize = '26', onOpenSettings }: { m: CardModel; place: ClockPlace; nav: NavStyle; onToggleMode: () => void; knowIcon?: KnowIcon; clockFont?: ClockFont; sub?: SubSecond; weight?: ClockWeight; knowTag?: KnowTag; titleSize?: TitleSize; theme?: 'light' | 'dark'; onToggleTheme?: () => void; expanded?: boolean; onToggleExpand?: () => void; upper?: ReactNode; phaseUI?: PhaseUI; phaseSize?: PhaseSize; onOpenSettings?: () => void }) {
  const p = m.item.problem;
  const inAttempt = m.cur.phase === 'solving' || m.cur.phase === 'paused' || m.cur.phase === 'opening';
  const isKnowledge = !!p.role?.startsWith('knowledge');
  const videos = m.item.watchFirst ?? [];
  const bookTip = videos.length
    ? `Knowledge problem: practises ${videos.length === 1 ? 'the video' : `the ${videos.length} videos`} before it (${videos.map((vd) => vd.title.replace(/^Watch\s*-\s*/i, '').replace(/\s*-\s*/g, ' – ')).join('; ')}). Don’t skip.`
    : 'Knowledge problem: practises a lesson video from the sheet. Don’t skip.';
  const inline = (
    <>
      {m.cur.assisted && m.cur.phase !== 'untouched' && <Tag tone="acc" title="A solution video or other help was used on this attempt">helped</Tag>}
      {p.videoUrl && (
        <button type="button" className={v.inlineIcon} data-on={m.cur.assisted ? 'true' : undefined} onClick={m.onVideo} aria-label="Watch video solution — counts as help" title="Video solution — counts as help">
          <Icon name={m.cur.assisted ? 'videoFilled' : 'video'} size={16} />
        </button>
      )}
    </>
  );
  const showKnow = isKnowledge || videos.length > 0;
  const knowEl = !showKnow ? null
    : knowTag === 'inline' ? <span className={v.kInline} title={bookTip}><Icon name={knowIcon} size={12} />Knowledge</span>
    : knowTag === 'outline' ? <span className={v.kOutline} title={bookTip}><Icon name={knowIcon} size={12} />Knowledge</span>
    : knowTag === 'tint' ? <span className={v.kTint} title={bookTip}><Icon name={knowIcon} size={12} />Practice</span>
    : <span className={v.kIcon} title={bookTip} role="img" aria-label={bookTip}><Icon name={knowIcon} size={12} /></span>;
  const title = <div className={v.titleWrap}><ProblemTitle problem={p} blind={m.blind} badges={inline} hideKnowledgeTag subExtra={knowEl} subExtraAsTag={knowTag !== 'inline'} /></div>;
  const menu = <div className={v.trailing}><MoreMenu m={m} /></div>;

  const top: ReactNode = place === 'right'
    ? (
      <>
        <div className={v.problemRow} style={{ paddingTop: 0, paddingBottom: 12 }}>
          <RingWithBadge m={m} />{title}
<Clock m={m} size={56} onToggleMode={onToggleMode} stacked sub={sub} lead={<>
          {phaseUI === 'cycle' && inAttempt && <PhaseCycle m={m} />}
          <button type="button" className={v.resetBtn} onClick={m.onResetTimer}
              data-hidden={m.cur.phase === 'untouched' || m.cur.phase === 'accepted' || !m.onResetTimer ? 'true' : undefined}
              aria-label="Reset timer: back to Ready, this time is removed" title="Reset timer — started by mistake?">
              <Icon name="reset" size={16} />
            </button>
          </>} />
        </div>
      </>
    )
    : (
      <div className={v.columns}>
        <div className={v.clockCol}><Clock m={m} size={56} onToggleMode={onToggleMode} stacked /></div>
        <div className={v.problemRow} style={{ padding: 0, flex: 1 }}><RingWithBadge m={m} />{title}{menu}</div>
      </div>
    );

  const topRow = (
    <div className={v.menuRow}>
      {phaseUI === 'top' && inAttempt && <span className={v.topPhases}><PhaseIcons m={m} /></span>}
      {onToggleExpand && (
        <button type="button" className={v.expandBtn} onClick={onToggleExpand} aria-expanded={!!expanded} aria-label={expanded ? 'Collapse history' : 'Show activity & history'} title={expanded ? 'Collapse' : 'Activity & history'}>
          <Icon name={expanded ? 'chevronDown' : 'chevronUp'} size={16} />
        </button>
      )}
      {menu}
      <ModeToggle countdown={m.target != null} disabled={m.cur.phase === 'accepted'} onToggle={onToggleMode} />
      {onToggleTheme && (
        <button type="button" className={v.modeToggle} onClick={onToggleTheme} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} title={theme === 'dark' ? 'Light mode' : 'Dark mode'}>
          <span key={theme} className={v.modeGlyph}><Icon name={theme === 'dark' ? 'sun' : 'moon'} size={16} /></span>
        </button>
      )}
      {onOpenSettings && (
        <button type="button" className={v.modeToggle} onClick={onOpenSettings} aria-label="Settings" title="Settings">
          <Icon name="settings" size={16} />
        </button>
      )}
    </div>
  );
  const topSwap = <>{topRow}<ProblemSwap k={m.index ?? 0}>{top}</ProblemSwap></>;
  return (
    <section className={v.card} aria-label="Current problem" style={{ ['--font-digits' as string]: fontOptions.find((f) => f.value === clockFont)!.family, ['--weight-light' as string]: weightOptions.find((w) => w.value === weight)!.weight, ...(weightOptions.find((w) => w.value === weight)!.soft ? { ['--clock-ink' as string]: 'var(--fg2)' } : {}), ...titleVars(titleSize) }}>
      {onToggleExpand && (
        <div className={v.upper} data-open={expanded ? 'true' : undefined} aria-hidden={!expanded}>
          <div>
            {upper ?? (
              <div className={v.upperInner}>
                <b>Activity &amp; history</b>
                <span>Upper part of the tray, next to plan</span>
              </div>
            )}
            <div className={v.upperSep} />
          </div>
        </div>
      )}
      {topSwap}
      <div className={v.bar} data-grid={phaseUI === 'bar' ? 'true' : undefined}>
        <span className={v.barLeft}>
          {phaseUI === 'menu' && inAttempt ? <span className={v.statusWithPhase}><StatusLine m={m} /><PhaseMenu m={m} /></span> : <StatusLine m={m} />}
        </span>
        {phaseUI === 'bar' && <span className={v.barCenter} data-show={inAttempt ? 'true' : undefined}><PhaseIcons m={m} size={phaseSize} /></span>}
        <span className={v.barRight}>
          <Switcher m={m} style={nav} />
          <span className={v.dotSep} aria-hidden="true" />
          <SessionTimer seconds={m.session} running={m.running} />
          <SessionRing done={m.acceptedToday} target={m.position.of} minutes={Math.floor(m.session / 60)} />
        </span>
      </div>
    </section>
  );
}
