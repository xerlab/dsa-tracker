/**
 * Settings (FR-70…76): opens in place of the card; ← back; Daily habit · Session · Challenges · Appearance.
 * Changes apply at once (no Save button) through the callbacks; the caller persists them. Markup, copy and
 * CSS follow prototype/src/explore/Settings.tsx. Presentational: values, progress and callbacks come from
 * the caller; only the open tab, the opened challenge and the new-challenge form live here.
 */
import {
  hm,
  type Challenge,
  type HabitSettings,
  type LevelId,
  type RecoveryInfo,
  type RestoreSummary,
  type Result,
  type SessionSettings,
} from '@dsa/core';
import {
  Icon,
  SegmentedControl,
  Select,
  SettingRow,
  Stepper,
  Switch,
  TimeSelect,
  type IconName,
  type Palette,
} from '@dsa/design-system';
import { useRef, useState, type ReactNode } from 'react';
import { DOW } from '../upper/historyData';
import { LEVELS, sameScope, type ChallengeScope } from '../upper/problemsData';
import {
  challengeView,
  dueDate,
  extendChallenge,
  FINISH_WITHIN,
  habitSummary,
  leftText,
  newChallenge,
  newChallengePreview,
  peekBackup,
  shortDate,
  type ChallengeData,
  type FinishWithin,
} from './settingsData';
import type { SyncStatus } from '../sync/useCodeforcesSync';
import s from './settings.module.css';
import { S, M, R } from '../strings';

export type SettingsTab = 'habit' | 'session' | 'challenges' | 'appearance';
export type Theme = 'light' | 'dark';

export interface SettingsViewProps {
  habit: HabitSettings;
  session: SessionSettings;
  theme: Theme;
  palette: Palette;
  challenges: readonly Challenge[];
  data: ChallengeData;
  onHabit: (v: HabitSettings) => void;
  onSession: (v: SessionSettings) => void;
  onTheme: (v: Theme) => void;
  onPalette: (v: Palette) => void;
  onCreateChallenge: (c: Challenge) => void;
  onDeleteChallenge: (id: string) => void;
  onClose: () => void;
  /** Opened from the Problems challenge button (FR-56, AC-55): the form pre-filled, or that challenge. */
  openChallenge?: ChallengeScope | undefined;
  /** New challenge ids (tests pass a fixed one). */
  newId?: () => string;
  /** Launch at sign-in (G-6, Q-5); the row is hidden when the platform can't tell. */
  signIn?: { on: boolean; onChange: (on: boolean) => void } | undefined;
  /** The last database recovery (Q-9); the line shows only after one happened. */
  recovery?: RecoveryInfo | null | undefined;
  /** Backup, restore and CSV (H-18); the group is hidden without it. */
  yourData?: YourDataActions | undefined;
  /** Codeforces auto-sync (H-17); the group is hidden without it. */
  codeforces?: CodeforcesProps | undefined;
}

/** H-17: the Codeforces group's state and actions. */
export interface CodeforcesProps {
  handle: string;
  on: boolean;
  status: SyncStatus;
  /** A new handle (saved when the field is left or Enter is pressed) or switch state. */
  onChange(handle: string, on: boolean): void;
  onSyncNow(): void;
  /** Epoch ms now, for "Synced 2 min ago". */
  now(): number;
}

/** H-18: what the "Your data" group does; each returns the saved file's path or an error. */
export interface YourDataActions {
  exportBackup(): Promise<Result<string>>;
  exportCsv(): Promise<Result<string>>;
  restore(text: string): Promise<Result<RestoreSummary>>;
}

export function SettingsView(p: SettingsViewProps) {
  const [tab, setTab] = useState<SettingsTab>(p.openChallenge ? 'challenges' : 'habit');
  return (
    <section className={s.view} data-pal={p.palette} aria-label={S.settings}>
      <div className={s.head}>
        <button
          type="button"
          className={s.back}
          onClick={p.onClose}
          aria-label={S.backToTheTray}
          title={S.back}
        >
          <Icon name="back" size={16} />
        </button>
        <h2 className={s.title}>{S.settings}</h2>
      </div>
      <div className={s.tabs}>
        <SegmentedControl
          label={S.settingsSection}
          value={tab}
          onChange={setTab}
          options={[
            { value: 'habit', label: S.dailyHabit },
            { value: 'session', label: 'Session' },
            { value: 'challenges', label: 'Challenges' },
            { value: 'appearance', label: 'Appearance' },
          ]}
        />
      </div>
      <div className={s.body} key={tab}>
        {tab === 'habit' && <HabitTab h={p.habit} onChange={p.onHabit} signIn={p.signIn} />}
        {tab === 'session' && (
          <>
            <SessionTab c={p.session} onChange={p.onSession} />
            {p.codeforces && <CodeforcesGroup cf={p.codeforces} />}
          </>
        )}
        {tab === 'challenges' && (
          <ChallengesTab
            list={p.challenges}
            data={p.data}
            habitDays={p.habit.days.filter(Boolean).length}
            draft={p.openChallenge}
            newId={p.newId ?? (() => crypto.randomUUID())}
            onCreate={p.onCreateChallenge}
            onDelete={p.onDeleteChallenge}
          />
        )}
        {tab === 'appearance' && (
          <>
            <AppearanceTab palette={p.palette} onPalette={p.onPalette} theme={p.theme} onTheme={p.onTheme} />
            {(p.recovery || p.yourData) && <YourData recovery={p.recovery ?? null} actions={p.yourData} />}
          </>
        )}
      </div>
    </section>
  );
}

function Group({
  title,
  icon,
  children,
  aside,
  added,
}: {
  title: string;
  icon: IconName;
  children: ReactNode;
  aside?: ReactNode;
  /** Marks a group the design doesn't have (the parity specs hide it). */
  added?: string | undefined;
}) {
  return (
    <div className={s.group} data-added={added}>
      <div className={s.groupHead}>
        <Icon name={icon} size={16} color="var(--fg3)" />
        <span>{title}</span>
        {aside && <span className={s.groupAside}>{aside}</span>}
      </div>
      <div className={s.rows}>{children}</div>
    </div>
  );
}

/* ---------------- Daily habit (FR-71) ---------------- */

const REMIND = [
  { value: 'off', label: 'Off' },
  { value: '5', label: '5 min' },
  { value: '10', label: '10 min' },
  { value: '15', label: '15 min' },
];

function HabitTab({
  h,
  onChange,
  signIn,
}: {
  h: HabitSettings;
  onChange: (v: HabitSettings) => void;
  signIn: SettingsViewProps['signIn'];
}) {
  const sum = habitSummary(h);
  return (
    <>
      <Group
        title={S.practiceHabit}
        icon="habit"
        aside={
          <Switch checked={h.on} onChange={(on) => onChange({ ...h, on })} label={S.dailyPracticeHabit} />
        }
      >
        <div className={s.dim} data-off={!h.on ? 'true' : undefined}>
          {/* H-3: at the start time the flyout opens (scheduler.rs) and nothing starts by itself, so
              the design's "Start the session timer by itself" row is removed. */}
          <SettingRow label={S.startAt} hint={S.theTrayOpensAndThe}>
            <TimeSelect label={S.startTime} value={h.time} onChange={(time) => onChange({ ...h, time })} />
          </SettingRow>
          <SettingRow label={S.length} hint={S.howLongTheHabitSession}>
            <Stepper
              label={S.habitLength}
              value={h.minutes}
              min={15}
              max={240}
              step={15}
              format={hm}
              onChange={(minutes) => onChange({ ...h, minutes })}
            />
          </SettingRow>
          <SettingRow label={S.days}>
            <span className={s.days} role="group" aria-label={S.practiceDays}>
              {DOW.map((d, i) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={h.days[i]}
                  onClick={() =>
                    onChange({
                      ...h,
                      days: h.days.map((v, j) => (j === i ? !v : v)) as HabitSettings['days'],
                    })
                  }
                >
                  {d.slice(0, 2)}
                </button>
              ))}
            </span>
          </SettingRow>
          <SettingRow label={S.remindMe} hint={S.aQuietNotificationNeverA}>
            <SegmentedControl
              label={S.reminder}
              value={h.remind}
              onChange={(remind) => onChange({ ...h, remind })}
              options={REMIND}
            />
          </SettingRow>
        </div>
        {/* Q-5: not dimmed with the habit; it is about the app, and serves the habit. */}
        {signIn && (
          <div data-added="q5-sign-in">
            <SettingRow label={S.openWhenISignIn} hint={S.itWaitsInTheTray}>
              <Switch checked={signIn.on} onChange={signIn.onChange} label={S.openWhenISignIn} />
            </SettingRow>
          </div>
        )}
      </Group>
      <div className={s.summaryLine}>
        {sum ? (
          <>
            {R.habitLine(<b key="d">{sum.days}</b>, <b key="t">{sum.time}</b>, <b key="l">{sum.length}</b>)}
          </>
        ) : (
          S.habitIsOff
        )}
      </div>
    </>
  );
}

/* ---------------- Session and problem timer (FR-72, FR-73) ---------------- */

function SessionTab({ c, onChange }: { c: SessionSettings; onChange: (v: SessionSettings) => void }) {
  return (
    <>
      <Group title={S.session} icon="timer">
        <SettingRow
          label={S.aSessionEnds}
          hint={
            c.ends === 'open'
              ? S.youStopWhenYouLike
              : c.ends === 'time'
                ? S.theRingAtTheBottom
                : S.theRingAtTheBottom2
          }
        >
          <SegmentedControl
            label={S.sessionEnds}
            value={c.ends}
            onChange={(ends) => onChange({ ...c, ends })}
            options={[
              { value: 'time', label: S.afterATime },
              { value: 'problems', label: S.afterNProblems },
              { value: 'open', label: 'Open' },
            ]}
          />
        </SettingRow>
        {c.ends === 'time' && (
          <SettingRow label={S.sessionLength}>
            <Stepper
              label={S.sessionLength2}
              value={c.minutes}
              min={15}
              max={300}
              step={15}
              format={hm}
              onChange={(minutes) => onChange({ ...c, minutes })}
            />
          </SettingRow>
        )}
        {c.ends === 'problems' && (
          <SettingRow label={S.problemsPerSession}>
            <Stepper
              label={S.problemsPerSession2}
              value={c.problems}
              min={1}
              max={12}
              onChange={(problems) => onChange({ ...c, problems })}
            />
          </SettingRow>
        )}
        {/* OPEN: OQ-27 / G-16 — the summary screen is not designed; only the choice is stored. */}
        <SettingRow label={S.whenItEnds}>
          <SegmentedControl
            label={S.whenTheSessionEnds}
            value={c.onEnd}
            onChange={(onEnd) => onChange({ ...c, onEnd })}
            options={[
              { value: 'summary', label: S.showASummary },
              { value: 'quiet', label: S.keepGoingQuietly },
            ]}
          />
        </SettingRow>
      </Group>
      <Group title={S.problemTimer} icon="hourglass">
        <SettingRow label={S.defaultLengthPerProblem} hint={S.theCountdownStartsFromThis}>
          <Stepper
            label={S.defaultLengthPerProblem2}
            value={c.problemMin}
            min={5}
            max={180}
            step={5}
            format={hm}
            onChange={(problemMin) => onChange({ ...c, problemMin })}
          />
        </SettingRow>
        <SettingRow label={S.adjustByDifficulty} hint={S.useTheSheetsPacingInstead}>
          <Switch
            checked={c.sheetPacing}
            onChange={(sheetPacing) => onChange({ ...c, sheetPacing })}
            label={S.adjustTheLengthByDifficulty}
          />
        </SettingRow>
        <SettingRow label={S.clockShows} hint={S.youCanStillSwitchPer}>
          <SegmentedControl
            label={S.defaultClock}
            value={c.clock}
            onChange={(clock) => onChange({ ...c, clock })}
            options={[
              { value: 'countdown', label: S.timeLeft },
              { value: 'stopwatch', label: S.timeSpent },
            ]}
          />
        </SettingRow>
      </Group>
    </>
  );
}

/* ---------------- Codeforces (H-17) ---------------- */

function syncLine(st: SyncStatus, now: number): { text: string; tone: 'ok' | 'rose' | 'muted' } {
  if (st.state === 'syncing') return { text: S.syncing, tone: 'muted' };
  if (st.state === 'error') return { text: st.error ?? '', tone: 'rose' };
  if (st.state === 'ok' && st.at !== null) {
    const min = Math.floor((now - st.at) / 60_000);
    return { text: M.syncedAgo(min < 1 ? null : hm(min), st.added), tone: 'muted' };
  }
  return { text: S.notSyncedYet, tone: 'muted' };
}

function CodeforcesGroup({ cf }: { cf: CodeforcesProps }) {
  const [draft, setDraft] = useState(cf.handle);
  const commit = () => {
    const h = draft.trim();
    if (h !== cf.handle) cf.onChange(h, cf.on);
  };
  const line = syncLine(cf.status, cf.now());
  return (
    <Group
      title={S.codeforces}
      icon="link"
      added="h17-codeforces"
      aside={
        <Switch checked={cf.on} onChange={(on) => cf.onChange(draft.trim(), on)} label={S.syncCodeforces} />
      }
    >
      <SettingRow label={S.handle} hint={S.handleHint}>
        <input
          className={s.textInput}
          type="text"
          value={draft}
          spellCheck={false}
          autoComplete="off"
          aria-label={S.yourHandle}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit();
          }}
        />
      </SettingRow>
      {cf.on && cf.handle && (
        <div className={s.syncRow}>
          <span className={s.dataNote} data-tone={line.tone} role="status">
            {line.text}
          </span>
          <button
            type="button"
            className={s.ghostBtn}
            disabled={cf.status.state === 'syncing'}
            onClick={cf.onSyncNow}
          >
            {S.syncNow}
          </button>
        </div>
      )}
    </Group>
  );
}

/* ---------------- Challenges (FR-74, FR-75) ---------------- */

function ChallengesTab({
  list,
  data,
  habitDays,
  draft,
  newId,
  onCreate,
  onDelete,
}: {
  list: readonly Challenge[];
  data: ChallengeData;
  habitDays: number;
  draft: ChallengeScope | undefined;
  newId: () => string;
  onCreate: (c: Challenge) => void;
  onDelete: (id: string) => void;
}) {
  const [open, setOpen] = useState<string>(() =>
    draft ? (list.find((c) => sameScope(c, draft))?.id ?? 'new') : (list[0]?.id ?? 'new'),
  );
  const current = list.find((c) => c.id === open);
  const view = current ? current.id : 'new';
  return (
    <div className={s.split}>
      <nav className={s.list} aria-label={S.challenges}>
        {list.map((c) => {
          const v = challengeView(c, data);
          return (
            <button
              key={c.id}
              type="button"
              className={s.listItem}
              aria-current={view === c.id ? 'true' : undefined}
              onClick={() => setOpen(c.id)}
              title={M.challengeTip(v.title, v.done, v.n)}
            >
              <MiniRing f={v.f} />
              <span className={s.listName}>{v.title}</span>
              <span className={s.listPct}>
                {/* Two text runs, as in the design, so "%" sits exactly where it does there. */}
                {Math.round(v.f * 100)}%
              </span>
              {v.behind && <span className={s.listDot} title={v.pace.text} />}
            </button>
          );
        })}
        <button
          type="button"
          className={s.listItem}
          data-new="true"
          aria-current={view === 'new' ? 'true' : undefined}
          onClick={() => setOpen('new')}
        >
          <Icon name="add" size={14} />
          <span className={s.listName}>{S.newChallenge}</span>
        </button>
      </nav>
      <div className={s.pane} key={view}>
        {current ? (
          <ChallengeCard
            c={current}
            data={data}
            onExtend={(weeks) => onCreate(extendChallenge(current, data.today, weeks))}
            onRemove={() => {
              // EC-16: removing the last one opens New challenge.
              const rest = list.filter((x) => x.id !== current.id);
              onDelete(current.id);
              setOpen(rest[0]?.id ?? 'new');
            }}
          />
        ) : (
          <NewChallenge
            data={data}
            habitDays={habitDays}
            draft={draft}
            {...(list[0] ? { onCancel: () => setOpen(list[0]!.id) } : {})}
            onCreate={(kind, level, topic, weeks) => {
              const c = newChallenge(newId(), data.today, kind, level, topic, weeks);
              onCreate(c);
              setOpen(c.id);
            }}
          />
        )}
      </div>
    </div>
  );
}

function MiniRing({ f }: { f: number }) {
  const r = 5.5;
  const c = 2 * Math.PI * r;
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" style={{ flex: 'none' }}>
      <circle cx="7" cy="7" r={r} className={s.miniTrack} />
      {f > 0 && (
        <circle
          cx="7"
          cy="7"
          r={r}
          className={s.miniFill}
          strokeDasharray={`${f * c} ${c}`}
          transform="rotate(-90 7 7)"
        />
      )}
    </svg>
  );
}

function BigRing({ f, label }: { f: number; label: string }) {
  const r = 19;
  const c = 2 * Math.PI * r;
  return (
    <svg className={s.bigRing} width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
      <circle cx="22" cy="22" r={r} className={s.bigTrack} />
      {f > 0 && (
        <circle
          cx="22"
          cy="22"
          r={r}
          className={s.bigFill}
          strokeDasharray={`${f * c} ${c}`}
          transform="rotate(-90 22 22)"
        />
      )}
      <text x="22" y="26" textAnchor="middle" className={s.bigText}>
        {label}
      </text>
    </svg>
  );
}

function ChallengeCard({
  c,
  data,
  onExtend,
  onRemove,
}: {
  c: Challenge;
  data: ChallengeData;
  onExtend: (weeks: FinishWithin) => void;
  onRemove: () => void;
}) {
  const v = challengeView(c, data);
  return (
    <article className={s.detail} aria-label={v.title}>
      <div className={s.cardTop}>
        <BigRing f={v.f} label={v.pct} />
        <div className={s.cardMain}>
          <div className={s.cardTitle}>
            {v.title}
            <span className={s.pace} data-tone={v.pace.tone}>
              {v.pace.text}
            </span>
          </div>
          <div className={s.cardSub}>{R.challengeSub(v.done, v.n, v.left)}</div>
          <div className={s.cardSub}>
            {v.overdue > 0 ? R.wasDue(v.due) : R.dueDaysLeft(v.due, v.daysLeft)}
          </div>
        </div>
        <button
          type="button"
          className={s.iconBtn}
          onClick={onRemove}
          aria-label={M.removeChallenge(v.title)}
          title={S.removeChallenge}
        >
          <Icon name="trash" size={14} />
        </button>
      </div>
      {v.overdue > 0 && (
        // EC-15: an overdue challenge stays; a new due date, counted from today, restores its pace.
        <div className={s.extend} role="group" aria-label={S.extendBy}>
          <span>{S.extendBy}</span>
          {FINISH_WITHIN.map((w) => (
            <button
              key={w.value}
              type="button"
              className={s.ghostBtn}
              aria-label={M.extendChallenge(v.title, w.label)}
              onClick={() => onExtend(w.value)}
            >
              {w.label}
            </button>
          ))}
        </div>
      )}
      <div className={s.cardStats}>
        <div>
          <span>{S.today}</span>
          <b>{v.todayText}</b>
        </div>
        <div>
          <span>{S.dailyTarget}</span>
          <b>{v.targetText}</b>
        </div>
        <div>
          <span>{S.sessions}</span>
          <b>{v.sessions}</b>
        </div>
        <div>
          <span>{S.time}</span>
          <b>{v.time}</b>
        </div>
      </div>
      <div className={s.daily}>
        <span className={s.dailyLabel}>{S.last14Days}</span>
        <span className={s.dailyCells}>
          {v.cells.map((d) => (
            <span
              key={d.date}
              className={s.dCell}
              data-l={d.l}
              data-before={d.before ? 'true' : undefined}
              data-today={d.today ? 'true' : undefined}
              title={d.title}
            />
          ))}
        </span>
      </div>
    </article>
  );
}

function NewChallenge({
  data,
  habitDays,
  draft: init,
  onCancel,
  onCreate,
}: {
  data: ChallengeData;
  habitDays: number;
  draft: ChallengeScope | undefined;
  onCancel?: () => void;
  onCreate: (kind: ChallengeScope['kind'], level: LevelId, topic: string, weeks: FinishWithin) => void;
}) {
  const [kind, setKind] = useState<ChallengeScope['kind']>(init?.kind ?? 'topicLevel');
  const [level, setLevel] = useState<LevelId>(init?.level ?? 'C1');
  const [topic, setTopic] = useState(init?.topic ?? 'dp');
  const [weeks, setWeeks] = useState<FinishWithin>('4');
  const draft: ChallengeScope = { kind, level, topic };
  const pv = newChallengePreview(data, draft, weeks, habitDays);
  return (
    <div className={s.newPane}>
      <div className={s.cardTitle}>
        <Icon name="target" size={14} color="var(--fg3)" />
        {S.newChallenge}
      </div>
      <Field label={S.goal}>
        <SegmentedControl
          label={S.challengeGoal}
          value={kind}
          onChange={setKind}
          options={[
            { value: 'level', label: S.aLevel },
            { value: 'topic', label: S.aTopic },
            { value: 'topicLevel', label: S.topicInALevel },
          ]}
        />
      </Field>
      {kind !== 'topic' && (
        <Field label={S.level}>
          <Select
            label={S.level}
            value={level}
            onChange={setLevel}
            width={200}
            options={LEVELS.map((l) => ({
              value: l,
              label: M.levelOption(l),
              meta: leftText(
                data,
                kind === 'level'
                  ? { kind: 'level', level: l, topic: null }
                  : { kind: 'topicLevel', level: l, topic },
              ),
            }))}
          />
        </Field>
      )}
      {kind !== 'level' && (
        <Field label={S.topic}>
          <Select
            label={S.topic}
            value={topic}
            onChange={setTopic}
            width={200}
            options={data.topics.map((k) => {
              const m = leftText(
                data,
                kind === 'topic'
                  ? { kind: 'topic', topic: k, level: null }
                  : { kind: 'topicLevel', level, topic: k },
              );
              return { value: k, label: data.topicLabel(k), meta: m, disabled: m === 'none' };
            })}
          />
        </Field>
      )}
      <Field label={S.finishWithin} hint={M.due(shortDate(dueDate(data.today, weeks)))}>
        <SegmentedControl label={S.finishWithin} value={weeks} onChange={setWeeks} options={FINISH_WITHIN} />
      </Field>
      <div className={s.preview}>
        {pv.kind === 'empty' ? (
          <>{R.previewEmpty(pv.topic, pv.level)}</>
        ) : pv.kind === 'complete' ? (
          <>{R.previewComplete(pv.n)}</>
        ) : (
          <>
            {R.previewPace(<b key="t">{pv.title}</b>, pv.left, pv.n, pv.habitDays, <b key="r">{pv.rate}</b>)}
          </>
        )}
      </div>
      <div className={s.actions}>
        {onCancel && (
          <button type="button" className={s.ghostBtn} onClick={onCancel}>
            {S.cancel}
          </button>
        )}
        <button
          type="button"
          className={s.primaryBtn}
          disabled={pv.kind !== 'pace'}
          onClick={() => onCreate(kind, level, topic, weeks)}
        >
          {S.startChallenge}
        </button>
      </div>
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className={s.field} role="group" aria-label={label}>
      <span className={s.fieldLabel}>
        {label}
        {hint && <em>{hint}</em>}
      </span>
      {children}
    </div>
  );
}

/* ---------------- Your data (Q-9, H-18) ---------------- */

type DataNote = { tone: 'ok' | 'rose'; text: string } | null;

/**
 * The last recovery (Q-9) and, H-18, backup, restore and CSV. A restore asks in place (no dialog)
 * and replaces everything only after "Replace".
 */
function YourData({
  recovery: r,
  actions,
}: {
  recovery: RecoveryInfo | null;
  actions: YourDataActions | undefined;
}) {
  const [note, setNote] = useState<DataNote>(null);
  const [pending, setPending] = useState<{ text: string; date: string; attempts: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const run = async (f: () => Promise<Result<string>>) => {
    setBusy(true);
    const res = await f();
    setBusy(false);
    setNote(res.ok ? { tone: 'ok', text: M.savedTo(res.value) } : { tone: 'rose', text: res.error });
  };
  const chosen = async (f: File | undefined) => {
    if (!f) return;
    const text = await f.text();
    const peek = peekBackup(text);
    setPending(peek && { text, ...peek });
    setNote(peek ? null : { tone: 'rose', text: S.notABackup });
  };
  const replace = async () => {
    if (!pending || !actions) return;
    setBusy(true);
    const res = await actions.restore(pending.text);
    setBusy(false);
    setNote(
      res.ok ? { tone: 'ok', text: M.restoredBackupOf(pending.date) } : { tone: 'rose', text: res.error },
    );
    setPending(null);
  };
  return (
    <Group title={S.yourData} icon="database" added={r ? undefined : 'h18-your-data'}>
      {r && (
        <SettingRow
          label={S.restoredFromABackup}
          hint={`${r.backup ? M.restoredFrom(shortDate(r.on), shortDate(r.backup)) : M.startedEmpty(shortDate(r.on))} ${M.keptAs(r.kept)}`}
        />
      )}
      {actions && (
        <div data-added="h18-your-data">
          <SettingRow label={S.backUpYourProgress} hint={S.backUpHint}>
            <button
              type="button"
              className={s.ghostBtn}
              disabled={busy}
              onClick={() => void run(actions.exportBackup)}
            >
              {S.exportBackup}
            </button>
          </SettingRow>
          <SettingRow label={S.restoreFromABackup} hint={S.restoreHint}>
            <button
              type="button"
              className={s.ghostBtn}
              disabled={busy}
              onClick={() => file.current?.click()}
            >
              {S.chooseFile}
            </button>
            <input
              ref={file}
              type="file"
              accept=".json,application/json"
              hidden
              aria-label={S.restoreFromABackup}
              onChange={(e) => {
                void chosen(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </SettingRow>
          {pending && (
            <div className={s.confirm} role="group" aria-label={S.restoreFromABackup}>
              <span>{M.replaceWith(pending.date, pending.attempts)}</span>
              <button type="button" className={s.ghostBtn} onClick={() => setPending(null)}>
                {S.cancel}
              </button>
              <button type="button" className={s.primaryBtn} disabled={busy} onClick={() => void replace()}>
                {S.replace}
              </button>
            </div>
          )}
          <SettingRow label={S.exportForSpreadsheets} hint={S.csvHint}>
            <button
              type="button"
              className={s.ghostBtn}
              disabled={busy}
              onClick={() => void run(actions.exportCsv)}
            >
              {S.exportCsv}
            </button>
          </SettingRow>
          {note && (
            <div className={s.dataNote} data-tone={note.tone} role="status">
              {note.text}
            </div>
          )}
        </div>
      )}
    </Group>
  );
}

/* ---------------- Appearance (FR-76) ---------------- */

const SWATCH: Record<Palette, string> = {
  sky: '#4d8bcf',
  green: '#4aa974',
  teal: '#3f9e94',
  indigo: '#716ccc',
  amber: '#cf9a3e',
};
/** The swatch order of the design (Teal first, the default). */
const SWATCH_ORDER: readonly Palette[] = ['teal', 'green', 'indigo', 'amber', 'sky'];

function AppearanceTab({
  palette,
  onPalette,
  theme,
  onTheme,
}: {
  palette: Palette;
  onPalette: (v: Palette) => void;
  theme: Theme;
  onTheme: (t: Theme) => void;
}) {
  return (
    <Group title={S.appearance} icon="paint">
      <SettingRow label={S.theme}>
        <SegmentedControl
          label={S.theme}
          value={theme}
          onChange={onTheme}
          options={[
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
          ]}
        />
      </SettingRow>
      <SettingRow label={S.problemsColour} hint={S.historyAlwaysStaysSkySo}>
        <span className={s.swatches} role="radiogroup" aria-label={S.problemsColour}>
          {SWATCH_ORDER.map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={palette === k}
              onClick={() => onPalette(k)}
              title={k[0]!.toUpperCase() + k.slice(1)}
              aria-label={k}
            >
              <i style={{ background: SWATCH[k] }} />
            </button>
          ))}
        </span>
      </SettingRow>
    </Group>
  );
}
