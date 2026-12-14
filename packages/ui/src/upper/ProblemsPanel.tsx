/**
 * Problems block (FR-50…59a, FR-66…69b): Learning and Practicing (by level / by topic), the sheet as boxes,
 * the ⓘ status popup and the challenge button. Markup and copy follow prototype/src/explore/Problems.tsx.
 * Presentational: rows, challenges and callbacks come from the caller; only view state lives here.
 */
import { hm, subtopicLabel, type LevelId, type ProblemStatus } from '@dsa/core';
import { Icon, IconSwitch, SegmentedControl, type Palette } from '@dsa/design-system';
import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import {
  challengeTitle,
  learnTopics as learnTopicsOf,
  LEVELS,
  sameScope,
  splitSubs,
  STATUS_L,
  STATUS_LABEL,
  STATUS_SHORT,
  statOf,
  subState,
  subtopicsOf,
  topicList,
  UNTAGGED,
  type ChallengeScope,
  type ProblemRow,
  type Stat,
} from './problemsData';
import u from './upper.module.css';

export type ProblemsMode = 'level' | 'topic';
export type ProblemsArea = 'learn' | 'practice';

const SIDE_W = 232;
const ROWS = 12;
const MAX_COLS = 20;

export interface ProblemsPanelProps {
  rows: readonly ProblemRow[];
  topicLabel: (id: string) => string;
  /** The problem open in the card (ringed, FR-53). */
  currentProblemId?: string | undefined;
  palette: Palette;
  challenges?: readonly ChallengeScope[];
  initialMode?: ProblemsMode;
  initialArea?: ProblemsArea;
  initialLevel?: LevelId;
  onModeChange?: (mode: ProblemsMode) => void;
  onLevelChange?: (level: LevelId) => void;
  /** Start or open a challenge for this scope (FR-56; Settings → Challenges is Phase 7). */
  onChallenge?: (scope: ChallengeScope) => void;
}

export function ProblemsPanel({
  rows: all,
  topicLabel,
  currentProblemId,
  palette,
  challenges = [],
  initialMode = 'level',
  initialArea = 'practice',
  initialLevel = 'C1',
  onModeChange,
  onLevelChange,
  onChallenge,
}: ProblemsPanelProps) {
  const label = (t: string) => topicLabel(t);
  const [area, setArea] = useState<ProblemsArea>(initialArea);
  const [mode, setMode] = useState<ProblemsMode>(initialMode);
  // Learning (default topic Graph, FR-67)
  const [learnTopic, setLearnTopic] = useState('graph');
  const [showAllSubs, setShowAllSubs] = useState(false);
  const [pathEnd, setPathEnd] = useState(false);
  // By level
  const [level, setLevel] = useState<LevelId>(initialLevel);
  const [levelTopic, setLevelTopic] = useState<string | null>(null);
  // By topic
  const [topic, setTopic] = useState('graph');
  const [topicLevel, setTopicLevel] = useState<LevelId | 'all'>('all');
  // Shared
  const [hoverLevel, setHoverLevel] = useState<LevelId | 'all' | null>(null);
  const [focusStatus, setFocusStatus] = useState<ProblemStatus | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [listEnd, setListEnd] = useState(false);

  const byI = useMemo(() => new Map(all.map((r) => [r.i, r])), [all]);
  const inLevel = useMemo(() => all.filter((r) => r.level === level), [all, level]);
  const inTopic = useMemo(() => all.filter((r) => r.topic === topic), [all, topic]);
  const sidebar = useMemo(() => topicList(mode === 'level' ? inLevel : all), [mode, inLevel, all]);
  const shown =
    mode === 'level'
      ? levelTopic == null
        ? inLevel
        : inLevel.filter((r) => r.topic === levelTopic)
      : topicLevel === 'all'
        ? inTopic
        : inTopic.filter((r) => r.level === topicLevel);
  const sum = statOf(shown);
  const focus = hovered != null ? byI.get(hovered) : selected != null ? byI.get(selected) : undefined;

  const learnTopics = useMemo(() => learnTopicsOf(all), [all]);
  const learnSubs = useMemo(() => subtopicsOf(all.filter((r) => r.topic === learnTopic)), [all, learnTopic]);
  const learnSplit = splitSubs(learnSubs);
  const nextUp = learnSubs.find((x) => x.done === 0 && learnSplit.main.includes(x));
  const learnStarted = learnSubs.filter((x) => x.done > 0).length;
  const learnCovered = learnSubs.filter((x) => subState(x) === 'c').length;

  const scope: ChallengeScope =
    area === 'learn'
      ? { kind: 'topic', topic: learnTopic, level: null }
      : mode === 'level'
        ? levelTopic == null
          ? { kind: 'level', level, topic: null }
          : { kind: 'topicLevel', level, topic: levelTopic }
        : topicLevel === 'all'
          ? { kind: 'topic', topic, level: null }
          : { kind: 'topicLevel', level: topicLevel, topic };
  const existing = challenges.find((c) => sameScope(c, scope));
  const scopeSum = area === 'learn' ? statOf(all.filter((r) => r.topic === learnTopic)) : sum;
  const scopeDone = scopeSum.n > 0 && scopeSum.done === scopeSum.n;
  const scopeTitle = challengeTitle(scope, label);
  const resetPick = () => {
    setSelected(null);
    setListEnd(false);
  };
  const levelStatFor = (l: LevelId | 'all') =>
    statOf(
      mode === 'level'
        ? all.filter((r) => r.level === l)
        : l === 'all'
          ? inTopic
          : inTopic.filter((r) => r.level === l),
    );
  const onTabHover = (e: MouseEvent) => {
    const b = (e.target as HTMLElement).closest('button');
    setHoverLevel(b ? (b.textContent === 'All' ? 'all' : (b.textContent as LevelId)) : null);
  };
  const onListScroll = (e: { currentTarget: HTMLElement }) => {
    const el = e.currentTarget;
    setListEnd(el.scrollTop + el.clientHeight >= el.scrollHeight - 2);
  };

  // Header stat: by level → the hovered (else selected) level; by topic → the topic at that level
  const hl = hoverLevel ?? (mode === 'level' ? level : topicLevel);
  const hs = levelStatFor(hl);
  const hovering = hoverLevel != null;
  const headLabel =
    mode === 'level' ? (hovering ? `Level ${hl}` : '') : `${label(topic)}${hl !== 'all' ? ` · ${hl}` : ''}`;

  return (
    <div className={u.panel} data-pal={palette} aria-label="Problems" role="region">
      <div className={u.head}>
        {area === 'learn' ? (
          <span
            className={u.headStat}
            title={`${learnStarted} of ${learnSubs.length} subtopics started · ${learnCovered} covered`}
          >
            <MiniRing f={learnSubs.length ? learnStarted / learnSubs.length : 0} size={16} />
            <span className={u.headName}>{label(learnTopic)}</span>
            <span>
              {learnStarted} of {learnSubs.length} subtopics started
            </span>
            {learnCovered > 0 && <span className={u.headExtra}>· {learnCovered} covered</span>}
          </span>
        ) : (
          <>
            {mode === 'level' && (
              <span onMouseOver={onTabHover} onMouseLeave={() => setHoverLevel(null)}>
                <SegmentedControl
                  label="Sheet level"
                  value={level}
                  onChange={(l) => {
                    setLevel(l);
                    setLevelTopic(null);
                    resetPick();
                    onLevelChange?.(l);
                  }}
                  options={LEVELS.map((l) => ({ value: l, label: l }))}
                />
              </span>
            )}
            <span
              className={u.headStat}
              data-hover={hovering ? 'true' : undefined}
              title={`${hs.done} of ${hs.n} accepted`}
            >
              <MiniRing f={hs.n ? hs.done / hs.n : 0} size={16} />
              {headLabel && <span className={u.headName}>{headLabel}</span>}
              <span>
                {hs.done} of {hs.n}
              </span>
              {(hovering || mode === 'topic') && hs.helped > 0 && (
                <span className={u.headExtra}>· {hs.helped} with help</span>
              )}
              {(hovering || mode === 'topic') && hs.deferred > 0 && (
                <span className={u.headExtra}>· {hs.deferred} deferred</span>
              )}
            </span>
          </>
        )}
        <span className={u.grow} />
        {area === 'practice' && (
          <IconSwitch
            label="Practise by"
            value={mode}
            onChange={(v) => {
              setMode(v);
              resetPick();
              onModeChange?.(v);
            }}
            items={[
              { value: 'topic', icon: 'byTopic', title: 'By topic' },
              { value: 'level', icon: 'byLevel', title: 'By level' },
            ]}
          />
        )}
        <IconSwitch
          label="Learning or practicing"
          value={area}
          onChange={(v) => {
            setArea(v);
            resetPick();
            setHovered(null);
          }}
          items={[
            { value: 'learn', icon: 'bookBulb', title: 'Learning' },
            { value: 'practice', icon: 'practicing', title: 'Practicing' },
          ]}
        />
      </div>

      <div className={u.gridBlock}>
        {area === 'learn' ? (
          <div className={u.sideGrid}>
            <aside className={u.topicCol} style={{ width: SIDE_W }} aria-label="Topics">
              <div
                className={u.topicList}
                data-mode="learn"
                data-end={listEnd ? 'true' : undefined}
                onScroll={onListScroll}
              >
                {learnTopics.map(([t, s]) => (
                  <TopicRow
                    key={t}
                    on={learnTopic === t}
                    onClick={() => {
                      setLearnTopic(t);
                      setShowAllSubs(false);
                      setPathEnd(false);
                    }}
                    label={label(t)}
                    s={s}
                    tip={`${s.done} of ${s.n} subtopics started`}
                  />
                ))}
              </div>
            </aside>
            <div className={`${u.gridCol} ${u.learnCol}`}>
              <div className={u.pathHead}>In the order the sheet teaches them</div>
              <ol
                className={u.path}
                key={learnTopic}
                data-end={pathEnd ? 'true' : undefined}
                aria-label={`${label(learnTopic)} subtopics`}
                onScroll={(e) => {
                  const el = e.currentTarget;
                  setPathEnd(el.scrollTop + el.clientHeight >= el.scrollHeight - 2);
                }}
              >
                {(showAllSubs ? learnSubs : learnSplit.main).map((x) => {
                  const k = subState(x);
                  const next = x === nextUp;
                  return (
                    <li
                      key={x.tag}
                      className={u.pathRow}
                      data-state={k}
                      data-next={next ? 'true' : undefined}
                      title={`${subtopicLabel(x.tag)} · ${x.done} of ${x.n} solved · first in ${x.level}`}
                    >
                      <span className={u.pathLv}>{x.level}</span>
                      <SubRing x={x} />
                      <span className={u.pathName}>{subtopicLabel(x.tag)}</span>
                      {next ? (
                        <span className={u.nextUp}>Next up</span>
                      ) : (
                        k !== 'y' && (
                          <span className={u.pathCt}>
                            {x.done}/{x.n}
                          </span>
                        )
                      )}
                    </li>
                  );
                })}
                {learnSplit.rest.length > 0 && (
                  <li className={u.pathMore}>
                    <button type="button" onClick={() => setShowAllSubs((v) => !v)}>
                      {showAllSubs
                        ? 'Show main subtopics only'
                        : `+ ${learnSplit.rest.length} smaller subtopics`}
                    </button>
                  </li>
                )}
              </ol>
            </div>
          </div>
        ) : (
          <div className={u.sideGrid}>
            <aside className={u.topicCol} style={{ width: SIDE_W }} aria-label="Topics">
              {mode === 'level' && (
                <TopicRow
                  on={levelTopic == null}
                  onClick={() => {
                    setLevelTopic(null);
                    resetPick();
                  }}
                  label="All topics"
                  s={statOf(inLevel)}
                />
              )}
              <div
                className={u.topicList}
                data-mode={mode}
                data-end={listEnd ? 'true' : undefined}
                onScroll={onListScroll}
              >
                {sidebar.map(([t, s]) => {
                  const on = mode === 'level' ? levelTopic === t : topic === t;
                  const pick = () => {
                    if (mode === 'level') setLevelTopic(on ? null : t);
                    else {
                      setTopic(t);
                      setTopicLevel('all');
                    }
                    resetPick();
                  };
                  return (
                    <TopicRow key={t} on={on} onClick={pick} label={label(t)} s={s} muted={t === UNTAGGED} />
                  );
                })}
              </div>
            </aside>
            <div className={u.gridCol}>
              {mode === 'topic' && (
                <div
                  className={u.levelPick}
                  role="radiogroup"
                  aria-label="Level"
                  onMouseOver={onTabHover}
                  onMouseLeave={() => setHoverLevel(null)}
                >
                  {(['all', ...LEVELS] as const).map((l) => {
                    const s = levelStatFor(l);
                    return (
                      <button
                        key={l}
                        type="button"
                        role="radio"
                        aria-checked={topicLevel === l}
                        disabled={s.n === 0}
                        onClick={() => {
                          setTopicLevel(l);
                          resetPick();
                        }}
                        title={
                          s.n
                            ? `${label(topic)}${l === 'all' ? '' : ` · ${l}`}: ${s.done} of ${s.n}`
                            : `No ${label(topic)} problems in ${l}`
                        }
                      >
                        {l === 'all' ? 'All' : l}
                      </button>
                    );
                  })}
                </div>
              )}
              <Grid
                rows={shown}
                focusStatus={focusStatus}
                currentProblemId={currentProblemId}
                selected={selected}
                showLevel={mode === 'topic'}
                label={label}
                // OPEN: OQ-6 → G-16 (provisional): clicking a box only selects it.
                onSelect={(i) => setSelected(selected === i ? null : i)}
                onHover={setHovered}
              />
            </div>
          </div>
        )}
      </div>

      <div className={u.below}>
        {focus && area === 'practice' ? (
          <div className={`${u.summary} ${u.hoverLine}`}>
            <span className={u.hoverName}>{focus.name}</span>
            <span className={u.sep} />
            <span>{mode === 'topic' ? focus.level : label(focus.topic)}</span>
            <span className={u.sep} />
            <span>{focus.judge}</span>
            <span className={u.sep} />
            <span>
              {focus.status === 'helped' ? 'With help' : STATUS_LABEL[focus.status]}
              {focus.minutes ? ` · ${hm(focus.minutes)}` : ''}
            </span>
          </div>
        ) : (
          <button
            type="button"
            className={u.challengeBtn}
            disabled={scopeDone}
            onClick={() => onChallenge?.(scope)}
            title={
              scopeDone
                ? 'All done here'
                : existing
                  ? `Open the “${scopeTitle}” challenge`
                  : `Start a challenge: ${scopeTitle}`
            }
          >
            <Icon name="trophy" size={14} />
            {scopeDone ? (
              'All done here'
            ) : existing ? (
              <>
                Challenge · <b>{scopeTitle}</b>
              </>
            ) : (
              <>
                Start challenge · <b>{scopeTitle}</b>
              </>
            )}
          </button>
        )}
        {!(focus && area === 'practice') && <span className={u.grow} />}
        {area === 'practice' && !focus && (
          <StatusInfo sum={sum} focusStatus={focusStatus} onFocus={setFocusStatus} />
        )}
        {area === 'learn' && (
          <span className={`${u.legend} ${u.learnKey}`} aria-label="Subtopic states">
            <span>
              <SubRing x={{ done: 0, n: 1 }} />
              Not yet
            </span>
            <span>
              <SubRing x={{ done: 1, n: 2 }} />
              Learning
            </span>
            <span>
              <SubRing x={{ done: 1, n: 1 }} />
              Covered
            </span>
          </span>
        )}
      </div>
    </div>
  );
}

/* Boxes: one per problem, sheet order, column by column (FR-53) */
function Grid({
  rows,
  focusStatus,
  currentProblemId,
  selected,
  showLevel,
  label,
  onSelect,
  onHover,
}: {
  rows: readonly ProblemRow[];
  focusStatus: ProblemStatus | null;
  currentProblemId: string | undefined;
  selected: number | null;
  showLevel: boolean;
  label: (t: string) => string;
  onSelect: (i: number) => void;
  onHover: (i: number | null) => void;
}) {
  const R = Math.max(ROWS, Math.ceil(rows.length / MAX_COLS));
  const cols = Math.max(1, Math.ceil(rows.length / R));
  return (
    <div
      className={`${u.boxes} ${u.pboxes}`}
      onMouseLeave={() => onHover(null)}
      style={{
        ['--c' as string]: '14px',
        ['--g' as string]: '2px',
        ['--n' as string]: cols,
        ['--r' as string]: R,
      }}
    >
      <div className={u.pgrid}>
        {rows.map((r) => {
          const tip = `${r.name} · ${showLevel ? r.level : label(r.topic)} · ${STATUS_LABEL[r.status]}`;
          return (
            <button
              key={r.i}
              type="button"
              className={u.cell}
              data-l={STATUS_L[r.status]}
              data-today={r.problemId === currentProblemId ? 'true' : undefined}
              data-dim={focusStatus && r.status !== focusStatus ? 'true' : undefined}
              aria-pressed={selected === r.i}
              title={tip}
              aria-label={tip}
              onClick={() => onSelect(r.i)}
              onMouseEnter={() => onHover(r.i)}
              onFocus={() => onHover(r.i)}
            />
          );
        })}
      </div>
      {rows.length === 0 && <span className={u.none}>No problems</span>}
    </div>
  );
}

function TopicRow({
  on,
  onClick,
  label,
  s,
  muted,
  tip,
}: {
  on: boolean;
  onClick: () => void;
  label: string;
  s: Stat;
  muted?: boolean;
  tip?: string;
}) {
  return (
    <button
      type="button"
      className={u.topic}
      aria-pressed={on}
      data-muted={muted ? 'true' : undefined}
      onClick={onClick}
      title={
        tip ??
        (muted
          ? `No topic in the sheet’s Topics tab · ${s.done} of ${s.n} accepted`
          : `${s.done} of ${s.n} accepted`)
      }
    >
      <span className={u.topicName}>{label}</span>
      <span className={u.topicCount}>
        {s.done}/{s.n}
      </span>
      <MiniRing f={s.n ? s.done / s.n : 0} />
    </button>
  );
}

function MiniRing({ f, size = 14 }: { f: number; size?: number }) {
  const r = size / 2 - 1.5;
  const c = 2 * Math.PI * r;
  const m = size / 2;
  return (
    <svg className={u.ring} width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <circle cx={m} cy={m} r={r} className={u.ringTrack} />
      {f > 0 && (
        <circle
          cx={m}
          cy={m}
          r={r}
          className={u.ringFill}
          data-full={f >= 1 ? 'true' : undefined}
          strokeDasharray={`${f * c} ${c}`}
          transform={`rotate(-90 ${m} ${m})`}
        />
      )}
    </svg>
  );
}

/* ⓘ: the box colours with counts, and the status filter (FR-55) */
function StatusInfo({
  sum,
  focusStatus,
  onFocus,
}: {
  sum: Stat;
  focusStatus: ProblemStatus | null;
  onFocus: (s: ProblemStatus | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: globalThis.MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // The first Escape closes the popup, not the flyout.
        e.stopImmediatePropagation();
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', h);
    window.addEventListener('keydown', k, true);
    return () => {
      document.removeEventListener('mousedown', h);
      window.removeEventListener('keydown', k, true);
    };
  }, [open]);
  const counts: Record<ProblemStatus, number> = {
    todo: sum.n - sum.done - sum.deferred,
    deferred: sum.deferred,
    helped: sum.helped,
    accepted: sum.done - sum.helped,
  };
  return (
    <span className={u.infoWrap} ref={ref}>
      {focusStatus && (
        <button type="button" className={u.filterTag} onClick={() => onFocus(null)} title="Show all">
          <span className={u.key} data-l={STATUS_L[focusStatus]} />
          {STATUS_SHORT[focusStatus]}
          <Icon name="dismiss" size={10} />
        </button>
      )}
      <button
        type="button"
        className={u.infoBtn}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="What the colours mean"
        title="What the colours mean"
        onClick={() => setOpen((o) => !o)}
      >
        <Icon name="info" size={16} />
      </button>
      {open && (
        <div className={u.infoPop} role="dialog" aria-label="Box colours">
          <div className={u.infoPopHead}>
            Box colours <span>Click one to show only it</span>
          </div>
          {(['accepted', 'helped', 'deferred', 'todo'] as const).map((st) => (
            <button
              key={st}
              type="button"
              className={u.infoRow}
              aria-pressed={focusStatus === st}
              onClick={() => onFocus(focusStatus === st ? null : st)}
            >
              <span className={u.key} data-l={STATUS_L[st]} />
              <span className={u.infoName}>{STATUS_LABEL[st]}</span>
              <span className={u.infoNum}>{counts[st]}</span>
            </button>
          ))}
          <div className={u.infoFoot}>
            <span className={u.ringKey} />
            Ring: the problem open in the card
          </div>
        </div>
      )}
    </span>
  );
}

/* Subtopic state ring: empty (not yet) · partial arc (learning) · filled with a check (covered) */
function SubRing({ x }: { x: { done: number; n: number } }) {
  const r = 5.5;
  const c = 2 * Math.PI * r;
  const f = x.n ? x.done / x.n : 0;
  const full = f >= 1;
  return (
    <svg className={u.ring} width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <circle cx="7" cy="7" r={r} className={full ? u.subFull : u.ringTrack} />
      {f > 0 && !full && (
        <circle
          cx="7"
          cy="7"
          r={r}
          className={u.ringFill}
          strokeDasharray={`${f * c} ${c}`}
          transform="rotate(-90 7 7)"
        />
      )}
      {full && <path d="M4.4 7.2l1.7 1.7 3.5-3.7" className={u.subCheck} />}
    </svg>
  );
}
