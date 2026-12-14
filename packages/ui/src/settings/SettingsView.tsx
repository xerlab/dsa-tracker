/**
 * Settings (FR-70…76): opens in place of the card; ← back; Daily habit · Session · Challenges · Appearance.
 * Changes apply at once (no Save button) through the callbacks; the caller persists them. Markup, copy and
 * CSS follow prototype/src/explore/Settings.tsx. Presentational: values, progress and callbacks come from
 * the caller; only the open tab, the opened challenge and the new-challenge form live here.
 */
import { hm, type Challenge, type HabitSettings, type LevelId, type SessionSettings } from '@dsa/core';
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
import { useState, type ReactNode } from 'react';
import { DOW } from '../upper/historyData';
import { LEVELS, sameScope, type ChallengeScope } from '../upper/problemsData';
import {
  challengeView,
  dueDate,
  FINISH_WITHIN,
  habitSummary,
  leftText,
  newChallenge,
  newChallengePreview,
  shortDate,
  type ChallengeData,
  type FinishWithin,
} from './settingsData';
import s from './settings.module.css';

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
}

export function SettingsView(p: SettingsViewProps) {
  const [tab, setTab] = useState<SettingsTab>(p.openChallenge ? 'challenges' : 'habit');
  return (
    <section className={s.view} data-pal={p.palette} aria-label="Settings">
      <div className={s.head}>
        <button
          type="button"
          className={s.back}
          onClick={p.onClose}
          aria-label="Back to the tray"
          title="Back"
        >
          <Icon name="back" size={16} />
        </button>
        <h2 className={s.title}>Settings</h2>
      </div>
      <div className={s.tabs}>
        <SegmentedControl
          label="Settings section"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'habit', label: 'Daily habit' },
            { value: 'session', label: 'Session' },
            { value: 'challenges', label: 'Challenges' },
            { value: 'appearance', label: 'Appearance' },
          ]}
        />
      </div>
      <div className={s.body} key={tab}>
        {tab === 'habit' && <HabitTab h={p.habit} onChange={p.onHabit} />}
        {tab === 'session' && <SessionTab c={p.session} onChange={p.onSession} />}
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
          <AppearanceTab palette={p.palette} onPalette={p.onPalette} theme={p.theme} onTheme={p.onTheme} />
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
}: {
  title: string;
  icon: IconName;
  children: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <div className={s.group}>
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

function HabitTab({ h, onChange }: { h: HabitSettings; onChange: (v: HabitSettings) => void }) {
  const sum = habitSummary(h);
  return (
    <>
      <Group
        title="Practice habit"
        icon="habit"
        aside={
          <Switch checked={h.on} onChange={(on) => onChange({ ...h, on })} label="Daily practice habit" />
        }
      >
        <div className={s.dim} data-off={!h.on ? 'true' : undefined}>
          {/* OPEN: OQ-25 — what happens at the habit time is not decided; the settings are only stored. */}
          <SettingRow label="Start at" hint="The tray opens and the session is ready at this time">
            <TimeSelect label="Start time" value={h.time} onChange={(time) => onChange({ ...h, time })} />
          </SettingRow>
          <SettingRow label="Length" hint="How long the habit session lasts">
            <Stepper
              label="habit length"
              value={h.minutes}
              min={15}
              max={240}
              step={15}
              format={hm}
              onChange={(minutes) => onChange({ ...h, minutes })}
            />
          </SettingRow>
          <SettingRow label="Days">
            <span className={s.days} role="group" aria-label="Practice days">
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
          <SettingRow label="Remind me" hint="A quiet notification, never a sound">
            <SegmentedControl
              label="Reminder"
              value={h.remind}
              onChange={(remind) => onChange({ ...h, remind })}
              options={REMIND}
            />
          </SettingRow>
          <SettingRow label="Start the session timer by itself" hint="Otherwise it waits for you to press ▶">
            <Switch
              checked={h.autoStart}
              onChange={(autoStart) => onChange({ ...h, autoStart })}
              label="Start the session timer at the habit time"
            />
          </SettingRow>
        </div>
      </Group>
      <div className={s.summaryLine}>
        {sum ? (
          <>
            Every <b>{sum.days}</b> at <b>{sum.time}</b> for <b>{sum.length}</b>.
          </>
        ) : (
          'Habit is off.'
        )}
      </div>
    </>
  );
}

/* ---------------- Session and problem timer (FR-72, FR-73) ---------------- */

function SessionTab({ c, onChange }: { c: SessionSettings; onChange: (v: SessionSettings) => void }) {
  return (
    <>
      <Group title="Session" icon="timer">
        <SettingRow
          label="A session ends"
          hint={
            c.ends === 'open'
              ? 'You stop when you like; the session ring just counts problems'
              : c.ends === 'time'
                ? 'The ring at the bottom right fills with time'
                : 'The ring at the bottom right fills with accepted problems'
          }
        >
          <SegmentedControl
            label="Session ends"
            value={c.ends}
            onChange={(ends) => onChange({ ...c, ends })}
            options={[
              { value: 'time', label: 'After a time' },
              { value: 'problems', label: 'After N problems' },
              { value: 'open', label: 'Open' },
            ]}
          />
        </SettingRow>
        {c.ends === 'time' && (
          <SettingRow label="Session length">
            <Stepper
              label="session length"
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
          <SettingRow label="Problems per session">
            <Stepper
              label="problems per session"
              value={c.problems}
              min={1}
              max={12}
              onChange={(problems) => onChange({ ...c, problems })}
            />
          </SettingRow>
        )}
        {/* OPEN: OQ-27 / G-16 — the summary screen is not designed; only the choice is stored. */}
        <SettingRow label="When it ends">
          <SegmentedControl
            label="When the session ends"
            value={c.onEnd}
            onChange={(onEnd) => onChange({ ...c, onEnd })}
            options={[
              { value: 'summary', label: 'Show a summary' },
              { value: 'quiet', label: 'Keep going quietly' },
            ]}
          />
        </SettingRow>
      </Group>
      <Group title="Problem timer" icon="hourglass">
        <SettingRow
          label="Default length per problem"
          hint="The countdown starts from this for every problem"
        >
          <Stepper
            label="default length per problem"
            value={c.problemMin}
            min={5}
            max={180}
            step={5}
            format={hm}
            onChange={(problemMin) => onChange({ ...c, problemMin })}
          />
        </SettingRow>
        <SettingRow
          label="Adjust by difficulty"
          hint="Use the sheet’s pacing instead: 20 min for the easiest up to 90 min for the hardest"
        >
          <Switch
            checked={c.sheetPacing}
            onChange={(sheetPacing) => onChange({ ...c, sheetPacing })}
            label="Adjust the length by difficulty"
          />
        </SettingRow>
        <SettingRow label="Clock shows" hint="You can still switch per problem from the top row">
          <SegmentedControl
            label="Default clock"
            value={c.clock}
            onChange={(clock) => onChange({ ...c, clock })}
            options={[
              { value: 'countdown', label: 'Time left' },
              { value: 'stopwatch', label: 'Time spent' },
            ]}
          />
        </SettingRow>
      </Group>
    </>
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
      <nav className={s.list} aria-label="Challenges">
        {list.map((c) => {
          const v = challengeView(c, data);
          return (
            <button
              key={c.id}
              type="button"
              className={s.listItem}
              aria-current={view === c.id ? 'true' : undefined}
              onClick={() => setOpen(c.id)}
              title={`${v.title} · ${v.done} of ${v.n}`}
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
          <span className={s.listName}>New challenge</span>
        </button>
      </nav>
      <div className={s.pane} key={view}>
        {current ? (
          <ChallengeCard
            c={current}
            data={data}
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

function ChallengeCard({ c, data, onRemove }: { c: Challenge; data: ChallengeData; onRemove: () => void }) {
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
          <div className={s.cardSub}>
            {v.done} of {v.n} · {v.left} left
          </div>
          <div className={s.cardSub}>
            Due {v.due} · {v.daysLeft} days left
          </div>
        </div>
        <button
          type="button"
          className={s.iconBtn}
          onClick={onRemove}
          aria-label={`Remove challenge ${v.title}`}
          title="Remove challenge"
        >
          <Icon name="trash" size={14} />
        </button>
      </div>
      <div className={s.cardStats}>
        <div>
          <span>Today</span>
          <b>{v.todayText}</b>
        </div>
        <div>
          <span>Daily target</span>
          <b>{v.targetText}</b>
        </div>
        <div>
          <span>Sessions</span>
          <b>{v.sessions}</b>
        </div>
        <div>
          <span>Time</span>
          <b>{v.time}</b>
        </div>
      </div>
      <div className={s.daily}>
        <span className={s.dailyLabel}>Last 14 days</span>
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
        New challenge
      </div>
      <Field label="Goal">
        <SegmentedControl
          label="Challenge goal"
          value={kind}
          onChange={setKind}
          options={[
            { value: 'level', label: 'A level' },
            { value: 'topic', label: 'A topic' },
            { value: 'topicLevel', label: 'Topic in a level' },
          ]}
        />
      </Field>
      {kind !== 'topic' && (
        <Field label="Level">
          <Select
            label="Level"
            value={level}
            onChange={setLevel}
            width={200}
            options={LEVELS.map((l) => ({
              value: l,
              label: `Level ${l}`,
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
        <Field label="Topic">
          <Select
            label="Topic"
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
      <Field label="Finish within" hint={`Due ${shortDate(dueDate(data.today, weeks))}`}>
        <SegmentedControl label="Finish within" value={weeks} onChange={setWeeks} options={FINISH_WITHIN} />
      </Field>
      <div className={s.preview}>
        {pv.kind === 'empty' ? (
          <>
            The sheet has no {pv.topic} problems in {pv.level}. Pick another level or topic.
          </>
        ) : pv.kind === 'complete' ? (
          <>You’ve already finished all {pv.n} problems here.</>
        ) : (
          <>
            <b>{pv.title}</b>: {pv.left} of {pv.n} left. On your {pv.habitDays} practice days a week that’s
            about <b>{pv.rate}</b>.
          </>
        )}
      </div>
      <div className={s.actions}>
        {onCancel && (
          <button type="button" className={s.ghostBtn} onClick={onCancel}>
            Cancel
          </button>
        )}
        <button
          type="button"
          className={s.primaryBtn}
          disabled={pv.kind !== 'pace'}
          onClick={() => onCreate(kind, level, topic, weeks)}
        >
          Start challenge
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
    <Group title="Appearance" icon="paint">
      <SettingRow label="Theme">
        <SegmentedControl
          label="Theme"
          value={theme}
          onChange={onTheme}
          options={[
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
          ]}
        />
      </SettingRow>
      <SettingRow label="Problems colour" hint="History always stays Sky, so the two blocks look different">
        <span className={s.swatches} role="radiogroup" aria-label="Problems colour">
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
