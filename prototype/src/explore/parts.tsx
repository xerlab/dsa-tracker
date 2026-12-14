import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button, Icon, IconButton, Dot, TimerRing, TimeReadout, SessionTimer, spokenDuration, Tag, type TimerState, type IconName } from '../design-system';
import { ProblemTitle } from '../design-system/domain/problem';
import type { Flash, ItemState, SeqItem } from './useAttemptSim';
import x from './explore.module.css';

/** Everything a card option needs to render one moment. Live and static cards share it. */
export interface CardModel {
  /** true when the countdown target comes from the sheet's difficulty pacing (Settings → Session) */
  targetFromSheet?: boolean;
  item: SeqItem;
  cur: ItemState;
  target?: number;
  session: number;
  running: boolean;
  flash: Flash | null;
  position: { n: number; of: number; isLesson: boolean };
  acceptedToday: number;
  canPrev: boolean;
  canNext: boolean;
  blind?: boolean;
  onTimer?: () => void;
  onAccept?: () => void;
  onVideo?: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  onMenu?: (action: string) => void;
  goTo?: (index: number) => void;
  onResetTimer?: () => void;
  onPhase?: (p: 'read' | 'think' | 'code' | 'debug') => void;
  itemStates?: string[];
  problemNames?: string[];
  index?: number;
  /** Sheet videos still to watch before this problem (first = next). */
  pendingVideos?: { title: string; url: string }[];
  watchTotal?: number;
  onOpenVideo?: (v: { title: string; url: string }) => void;
  onMarkWatched?: (v: { title: string; url: string }) => void;
  allVideos?: { title: string; url: string }[];
  watchStyle?: WatchStyle;
  circleTone?: CircleTone;
}

export function timerStateOf(m: CardModel): TimerState {
  const { cur, item, target } = m;
  if (item.kind === 'lesson') return cur.phase === 'watched' ? 'accepted' : 'lesson';
  switch (cur.phase) {
    case 'untouched': return 'ready';
    case 'opening': return 'starting';
    case 'solving': return target && cur.elapsed > target ? 'overtime' : 'running';
    case 'paused':
    case 'deferred': return cur.elapsed > 0 ? 'paused' : 'ready';
    case 'accepted': return 'accepted';
    default: return 'ready';
  }
}

export function CardTimer({ m, size = 40 }: { m: CardModel; size?: number }) {
  return <TimerRing display="icon" state={timerStateOf(m)} elapsed={m.cur.elapsed} target={m.target} size={size} onActivate={m.onTimer} />;
}

/** The big clock above the title: countdown or stopwatch, Foundations display type. */
export function CardClock({ m, size = 56 }: { m: CardModel; size?: number }) {
  const { item, cur, target } = m;
  if (item.kind === 'lesson') {
    return (
      <span style={{ display: 'inline-flex', alignItems: 'baseline', gap: 10 }}>
        <span style={{ font: `300 ${size}px/${Math.round(size * 1.1)}px var(--font-digits)`, color: cur.phase === 'watched' ? 'var(--ok-fg)' : 'var(--fg3)', letterSpacing: '-0.01em' }}>Lesson</span>
        <span style={{ fontSize: 12, color: cur.phase === 'watched' ? 'var(--ok-fg)' : 'var(--fg3)' }}>{cur.phase === 'watched' ? 'watched' : 'not timed'}</span>
      </span>
    );
  }
  const cd = target != null;
  const over = cd && cur.elapsed > target!;
  const shownCountdown = over ? cur.elapsed - target! : (target ?? 0) - cur.elapsed;
  const value = cd && cur.phase !== 'accepted' ? shownCountdown : cur.elapsed;
  const sign = ''; // overtime is told by colour + caption, never a "+" on the big clock
  let tone: 'default' | 'muted' | 'attention' | 'ok' = 'default';
  let caption = cd ? 'left' : 'elapsed';
  switch (cur.phase) {
    case 'untouched': tone = 'muted'; caption = cd ? `target · sheet pace` : 'stopwatch'; break;
    case 'opening': caption = 'starting…'; break;
    case 'solving': if (over) { tone = 'attention'; caption = 'over target'; } break;
    case 'paused': tone = over ? 'attention' : 'muted'; caption = 'paused'; break;
    case 'deferred': tone = 'muted'; caption = 'deferred · ▶ resumes'; break;
    case 'accepted': tone = 'ok'; caption = 'accepted'; break;
  }
  return <TimeReadout seconds={value} sign={sign} tone={tone} caption={caption} size={size} />;
}

/** Numbers behind the big clock, for layouts that draw their own caption. */
export function clockInfo(m: CardModel) {
  const { cur, target } = m;
  const cd = target != null;
  const over = cd && cur.elapsed > target!;
  const value = cd && cur.phase !== 'accepted' ? (over ? cur.elapsed - target! : target! - cur.elapsed) : cur.elapsed;
  let tone: 'default' | 'muted' | 'attention' | 'ok' = 'default';
  let caption = cd ? 'left' : 'elapsed';
  switch (cur.phase) {
    case 'untouched': tone = 'muted'; caption = cd ? 'target' : 'stopwatch'; break;
    case 'opening': caption = 'starting…'; break;
    case 'solving': if (over) { tone = 'attention'; caption = 'over target'; } break;
    case 'paused': tone = over ? 'attention' : 'muted'; caption = 'paused'; break;
    case 'deferred': tone = 'muted'; caption = 'deferred'; break;
    case 'accepted': tone = 'ok'; caption = 'accepted'; break;
  }
  return { value, tone, caption, countdown: cd };
}

export function CardTitle({ m }: { m: CardModel }) {
  if (m.item.kind === 'lesson') {
    return (
      <div className={x.titleBlock}>
        <span className={x.lessonTitle}>{m.item.lessonTitle}</span>
        <span className={x.sub}>Lesson · {m.item.problem.level} · watch before the next set</span>
      </div>
    );
  }
  return (
    <div className={x.titleBlock}>
      <ProblemTitle problem={m.item.problem} blind={m.blind} badges={m.cur.assisted && m.cur.phase !== 'untouched' ? <Tag tone="acc" title="Solution video or other help was used on this attempt">helped</Tag> : undefined} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Status line: a recent event + undo has priority over attempt status */
/* ------------------------------------------------------------------ */
const flashIcon: Record<Flash['icon'], IconName> = { defer: 'defer', forward: 'forward', video: 'video', check: 'check', undo: 'undo', lesson: 'lesson' };

export function StatusLine({ m }: { m: CardModel }) {
  const { flash, cur, item, target } = m;
  if (flash) {
    const color = flash.tone === 'ok' ? 'var(--ok-fg)' : flash.tone === 'acc' ? 'var(--acc)' : flash.tone === 'attention' ? 'var(--rose)' : 'var(--fg3)';
    return (
      <span className={x.status} role="status" key={flash.id}>
        <Icon name={flashIcon[flash.icon]} size={12} color={color} />
        <span className={x.statusText}>{flash.text}</span>
        {flash.undo && <button type="button" className={x.undo} onClick={flash.undo}>Undo</button>}
      </span>
    );
  }
  // Sheet videos to watch first: shown here until watched, while the problem isn't under way yet.
  const next = m.pendingVideos?.[0];
  if (next && item.kind === 'problem' && cur.phase === 'untouched') {
    return <WatchLine m={m} next={next} />;
  }
  let lead: ReactNode = <Dot variant="outline" />;
  let text: ReactNode;
  if (item.kind === 'lesson') {
    if (cur.phase === 'watched') { lead = <Icon name="check" size={12} color="var(--ok-fg)" />; text = <><b className={x.ok}>Watched</b> · next set is unlocked in order</>; }
    else { lead = <Icon name="lesson" size={12} color="var(--acc)" />; text = <><b className={x.acc}>Lesson</b> · not timed · ✓ when watched</>; }
  } else {
    const over = target ? cur.elapsed - target : 0;
    switch (cur.phase) {
      case 'untouched':
        text = <><b>Ready</b>{target ? ` · target ${spokenDuration(target)}${m.targetFromSheet ? ' (sheet pace)' : ''}` : ' · stopwatch'}</>;
        break;
      case 'opening':
        lead = <Dot color="var(--live)" />;
        text = <><b className={x.acc}>Tracking started</b> · opening {item.problem.judge}…</>;
        break;
      case 'solving':
        if (cur.verdict) { lead = <Dot color="var(--rose)" />; text = <><b className={x.att}>{cur.verdict}</b> · still solving</>; }
        else if (over > 0) { lead = <Dot color="var(--rose)" pulse />; text = <><b className={x.att}>{spokenDuration(over)} past target</b> · keep going, or › to defer</>; }
        else { lead = <Dot color="var(--live)" pulse />; text = <><b className={x.acc}>Solving</b>{cur.attempts > 1 ? ` · attempt ${cur.attempts}` : ''}</>; }
        break;
      case 'paused':
        lead = <Icon name="pause" size={10} color="var(--fg3)" />;
        text = <><b>Paused</b> · {spokenDuration(cur.elapsed)} so far</>;
        break;
      case 'deferred':
        lead = <Icon name="defer" size={12} color="var(--fg3)" />;
        text = <><b>Deferred</b> · {spokenDuration(cur.elapsed)} kept · ▶ to resume</>;
        break;
      case 'accepted':
        lead = <Icon name="check" size={12} color="var(--ok-fg)" />;
        text = <><b className={x.ok}>Accepted</b> · {spokenDuration(cur.elapsed)}{cur.assisted ? ' · with help' : ''}</>;
        break;
      default:
        text = null;
    }
  }
  return (
    <span className={x.status} role="status">
      {lead}
      <span className={x.statusText}>{text}</span>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* "Watch first" line — four candidate designs                         */
/* ------------------------------------------------------------------ */
export type WatchStyle = 'short' | 'count' | 'noun' | 'icons';

/** "Watch - Thinking - Concretely - Symbolically - Pictorially" → "Concretely, Symbolically, Pictorially" */
export function shortVideoTitle(t: string) {
  const parts = t.replace(/^Watch\s*-\s*/i, '').split(/\s*-\s*/).map((x) => x.trim()).filter(Boolean);
  return (parts.length > 1 ? parts.slice(1) : parts).join(', ');
}
function fullVideoTitle(t: string) {
  return t.replace(/^Watch\s*-\s*/i, '').replace(/\s*-\s*/g, ' – ').trim();
}

/**
 * Circle with the video icon. Hover: the camera slides out and a check draws in.
 * Click: the circle fills green with a small pop, then the line moves to the next video.
 */
export type CircleTone = 'grey' | 'soft' | 'tint' | 'bare' | 'light';

function WatchedCircle({ label, onDone, tone = 'grey', watched = 0, total = 1 }: { label: string; onDone: () => void; tone?: CircleTone; watched?: number; total?: number }) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const t = window.setTimeout(onDone, reduce ? 0 : 520);
    return () => window.clearTimeout(t);
  }, [done, onDone]);
  return (
    <button type="button" className={x.watchCircle} data-tone={tone} data-done={done ? 'true' : undefined} onClick={() => setDone(true)} aria-label={`Mark “${label}” as watched`} title="Mark as watched">
      {total > 1 && <ProgressSegments watched={watched} total={total} />}
      <span className={x.wcCam}><Icon name="video" size={12} /></span>
      <svg className={x.wcCheck} viewBox="0 0 16 16" aria-hidden="true"><path d="M4 8.4l2.6 2.6L12 5.6" /></svg>
    </button>
  );
}

/** Thin segmented ring around the camera: one segment per video, watched ones filled. */
function ProgressSegments({ watched, total }: { watched: number; total: number }) {
  const r = 10.5, c = 12, len = 2 * Math.PI * r, gap = 2.2;
  const seg = len / total - gap;
  return (
    <svg className={x.wcRing} viewBox="0 0 24 24" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <circle key={i} cx={c} cy={c} r={r} fill="none" strokeWidth={1.5} data-on={i < watched ? 'true' : undefined}
          strokeDasharray={`${seg} ${len - seg}`} strokeDashoffset={-(i * (len / total)) + gap / 2} transform={`rotate(-90 ${c} ${c})`} />
      ))}
    </svg>
  );
}

function WatchLine({ m, next }: { m: CardModel; next: { title: string; url: string } }) {
  const total = m.watchTotal ?? 1;
  const n = total - (m.pendingVideos?.length ?? 1) + 1;
  const style = m.watchStyle ?? 'short';
  const full = fullVideoTitle(next.title);
  const tip = `Watch before this problem (${n} of ${total}): ${full}`;
  const tick = (
    <button type="button" className={x.tickBtn} onClick={() => m.onMarkWatched?.(next)} aria-label={`Mark “${full}” watched`} title="Mark watched">
      <Icon name="check" size={12} />
    </button>
  );
  if (style === 'short') {
    return (
      <span className={x.status} role="status">
        <WatchedCircle key={next.url} label={full} tone="light" watched={n - 1} total={total} onDone={() => m.onMarkWatched?.(next)} />
        <span className={x.watchText}>
          <button type="button" className={x.videoLink} onClick={() => m.onOpenVideo?.(next)} title={tip}>{shortVideoTitle(next.title)}</button>
        </span>
      </span>
    );
  }
  if (style === 'count') {
    return (
      <span className={x.status} role="status">
        <button type="button" className={x.watchChip} onClick={() => m.onOpenVideo?.(next)} title={tip}>
          <Icon name="video" size={12} />Watch {n}/{total}
        </button>
        {tick}
      </span>
    );
  }
  if (style === 'noun') {
    return (
      <span className={x.status} role="status">
        <span className={x.watchText}>
          <span className={x.watchLead} style={{ color: 'var(--fg3)' }}>Video:</span>
          <button type="button" className={x.videoLink} onClick={() => m.onOpenVideo?.(next)} title={tip}>{shortVideoTitle(next.title)}</button>
        </span>
        {tick}
      </span>
    );
  }
  // icons: one ▶ per video; opening one also marks it watched (Undo in the line)
  return (
    <span className={x.status} role="status">
      <span className={x.vidIcons} aria-label={`Videos before this problem: ${n - 1} of ${total} watched`}>
        {(m.allVideos ?? []).map((vd, i) => {
          const done = !(m.pendingVideos ?? []).some((p) => p.url === vd.url);
          const isNext = vd.url === next.url;
          return (
            <button key={vd.url} type="button" className={x.vidIcon} data-done={done ? 'true' : undefined} data-next={isNext ? 'true' : undefined}
              onClick={() => { m.onOpenVideo?.(vd); if (!done) m.onMarkWatched?.(vd); }}
              aria-label={`${i + 1}. ${fullVideoTitle(vd.title)}${done ? ' (watched)' : ''}`} title={`${i + 1}. ${fullVideoTitle(vd.title)}${done ? ' · watched' : ''}`}>
              <Icon name={done ? 'check12' : 'play'} size={done ? 10 : 9} />
            </button>
          );
        })}
      </span>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Pager: ‹ 2 of 3 › — navigation and position in today's plan         */
/* ------------------------------------------------------------------ */
export function Pager({ m }: { m: CardModel }) {
  const { position: p, acceptedToday } = m;
  const label = p.isLesson ? 'Lesson' : `${p.n} of ${p.of}`;
  const done = acceptedToday >= p.of;
  return (
    <span className={x.pager}>
      <IconButton icon="chevronLeft" label="Previous" size={24} iconSize={14} disabled={!m.canPrev} onClick={m.onPrev} />
      <span className={x.pagerText} title={`${acceptedToday} of ${p.of} accepted today`}>
        <span className="ds-tabular">{label}</span>
        <span className={x.pagerDots} aria-hidden="true">
          {Array.from({ length: p.of }, (_, i) => (
            <span key={i} data-on={i < acceptedToday ? 'true' : undefined} data-here={!p.isLesson && i === p.n - 1 ? 'true' : undefined} />
          ))}
        </span>
        {done && <Icon name="check12" size={10} color="var(--ok-fg)" />}
      </span>
      <IconButton on={(m.cur.phase === 'accepted' || m.cur.phase === 'watched') && m.canNext ? true : undefined} icon="chevronRight" label={m.cur.phase === 'untouched' || m.cur.phase === 'accepted' || m.item.kind === 'lesson' ? 'Next' : 'Next — defers this problem, time is kept'} size={24} iconSize={14} disabled={!m.canNext} onClick={m.onNext} />
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Overflow menu — less frequent, contextual actions                    */
/* ------------------------------------------------------------------ */
export function MoreMenu({ m, open: forceOpen, extra = [] }: { m: CardModel; open?: boolean; extra?: { k: string; icon: IconName; label: string; hint?: string }[] }) {
  const [open, setOpen] = useState(!!forceOpen);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open || forceOpen) return;
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', h); document.addEventListener('keydown', k);
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k); };
  }, [open, forceOpen]);
  const isProblem = m.item.kind === 'problem';
  const active = m.cur.phase !== 'untouched' && m.cur.phase !== 'accepted';
  const items: { k: string; icon: IconName; label: string; hint?: string; show: boolean; danger?: boolean }[] = [
    ...extra.map((e) => ({ ...e, show: true })),
    { k: 'defer', icon: 'defer', label: 'Defer for later', hint: 'Same as › on an open attempt', show: isProblem && active },
    { k: 'assist', icon: 'hint', label: m.cur.assisted ? 'Mark as solved independently' : 'Mark as solved with help', hint: 'Editorial, hint, friend…', show: isProblem && m.cur.phase !== 'untouched' },
    { k: 'resources', icon: 'open', label: 'Solutions & editorial links', hint: 'From the sheet row', show: isProblem },
    { k: 'copy', icon: 'open', label: 'Copy problem link', show: isProblem },
    { k: 'unaccept', icon: 'undo', label: 'Mark as not accepted', hint: 'Reopens the attempt, paused', show: isProblem && m.cur.phase === 'accepted' },
    { k: 'reset', icon: 'reset', label: 'Reset this attempt’s time', show: isProblem && m.cur.elapsed > 0 && m.cur.phase !== 'accepted', danger: true },
    { k: 'remove', icon: 'dismiss', label: 'Remove from today', hint: 'Stays in the sheet', show: true },
  ];
  return (
    <span className={x.menuWrap} ref={ref}>
      <IconButton icon="problemActions" label="Problem actions" size={28} onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu" />
      {open && (
        <span className={x.menu} role="menu">
          {items.filter((i) => i.show).map((i) => (
            <button key={i.k} type="button" role="menuitem" className={x.menuItem} data-danger={i.danger ? 'true' : undefined} onClick={() => { m.onMenu?.(i.k); if (!forceOpen) setOpen(false); }}>
              <Icon name={i.icon} size={14} />
              <span>{i.label}{i.hint && <em>{i.hint}</em>}</span>
            </button>
          ))}
        </span>
      )}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Accept controls                                                     */
/* ------------------------------------------------------------------ */
export function AcceptIcon({ m, size = 28 }: { m: CardModel; size?: 28 | 32 }) {
  const lesson = m.item.kind === 'lesson';
  const on = lesson ? m.cur.phase === 'watched' : m.cur.phase === 'accepted';
  return (
    <IconButton
      icon={on ? 'checkCircleFilled' : 'checkCircle'}
      label={lesson ? (on ? 'Watched — undo' : 'Mark lesson watched') : on ? 'Accepted — undo' : 'Mark accepted'}
      on={on}
      tone="ok"
      size={size}
      iconSize={size === 32 ? 20 : 18}
      round={size === 32}
      outline={size === 32 && !on}
      onClick={m.onAccept}
    />
  );
}

/** Option C: one labelled primary that follows the moment. */
export function AdaptivePrimary({ m }: { m: CardModel }) {
  const { item, cur } = m;
  if (item.kind === 'lesson') {
    return cur.phase === 'watched'
      ? <Button variant="accent" onClick={m.onNext} disabled={!m.canNext}>Next <Icon name="chevronRight" size={14} /></Button>
      : <Button variant="outline" icon="check" onClick={m.onAccept}>Watched</Button>;
  }
  if (cur.phase === 'accepted') return <Button variant="accent" onClick={m.onNext} disabled={!m.canNext}>Next <Icon name="chevronRight" size={14} /></Button>;
  if (cur.phase === 'untouched') return <Button variant="subtle" onClick={m.onNext} disabled={!m.canNext}>Skip</Button>;
  return <button type="button" className={x.acceptPill} onClick={m.onAccept}><Icon name="check" size={14} />Accepted</button>;
}

export function Divider() {
  return <span className={x.vdiv} aria-hidden="true" />;
}

export function VideoButton({ m }: { m: CardModel }) {
  const has = m.item.kind === 'problem' && !!m.item.problem.videoUrl;
  if (m.item.kind === 'lesson') return null;
  return <IconButton icon={m.cur.assisted ? 'videoFilled' : 'video'} on={m.cur.assisted || undefined} label={has ? (m.cur.assisted ? 'Video solution (opened)' : 'Watch video solution — counts as help') : 'No video solution in the sheet'} disabled={!has} onClick={m.onVideo} />;
}

export { SessionTimer };
