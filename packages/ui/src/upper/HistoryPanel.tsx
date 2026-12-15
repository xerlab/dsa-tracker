/**
 * History block, year view only (FR-60…65, F-5): half-year pages, Saturday-first weeks, Solved / Time
 * colouring, the day column (hovered, else selected, else today) and the period summary. H-21: the pager
 * reaches back to the first day with activity, with a year list and a Today button.
 * Markup and copy follow prototype/src/explore/History.tsx with the approved "stack" day info.
 */
import { hm, type HistoryMetric } from '@dsa/core';
import { Icon, Select } from '@dsa/design-system';
import { useMemo, useState } from 'react';
import {
  collectDays,
  dayTip,
  dayView,
  DOW,
  dowIdx,
  halfYear,
  historyReach,
  level,
  MONTHS,
  offsetForYear,
  parseDay,
  periodSummary,
  weekGrid,
  type DaySource,
  type DayView,
} from './historyData';
import u from './upper.module.css';
import { S, M, R } from '../strings';

const CELL = 14;
const GAP = 2;
/**
 * The pager always reaches at least this many half-years back (the prototype's one); with older activity
 * it reaches the half-year of the first active day (H-21, answers OQ-35).
 */
export const HISTORY_PAGES_BACK = 1;

export interface HistoryPanelProps {
  /** Today's local date, "YYYY-MM-DD" (from the Rust clock). */
  today: string;
  /** Counts per local day; today's include live activity (FR-65). */
  day: DaySource;
  initialMetric?: HistoryMetric;
  onMetricChange?: (m: HistoryMetric) => void;
  /** H-21: the first day with any activity, "YYYY-MM-DD", or null when there is none. */
  firstDay?: string | null;
}

export function HistoryPanel({
  today,
  day,
  initialMetric = 'solved',
  onMetricChange,
  firstDay = null,
}: HistoryPanelProps) {
  const [metric, setMetricState] = useState<HistoryMetric>(initialMetric);
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState(today);
  const [hovered, setHovered] = useState<string | null>(null);
  const setMetric = (m: HistoryMetric) => {
    setMetricState(m);
    onMetricChange?.(m);
  };

  const range = useMemo(() => halfYear(today, offset), [today, offset]);
  const days = collectDays(day, today, range);
  const sum = periodSummary(days);
  const reach = useMemo(() => historyReach(today, firstDay, HISTORY_PAGES_BACK), [today, firstDay]);
  const canBack = offset < reach.maxOffset;
  const shownYear = range.start.getFullYear();
  const goToday = () => {
    setOffset(0);
    setSelected(today);
  };
  const shownKey = hovered ?? selected;

  return (
    <div className={u.panel} role="region" aria-label={S.history}>
      <div className={u.head}>
        <span className={u.rangeLabel}>{range.label}</span>
        <span className={u.grow} />
        <span className={u.metric} role="radiogroup" aria-label={S.colourBy}>
          <button
            type="button"
            role="radio"
            aria-checked={metric === 'solved'}
            onClick={() => setMetric('solved')}
            title={S.colourBoxesByProblemsAccepted}
          >
            {S.solved}
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={metric === 'time'}
            onClick={() => setMetric('time')}
            title={S.colourBoxesByPracticeTime}
          >
            {S.time}
          </button>
        </span>
        {reach.years.length > 1 && (
          <span data-added="h21-years">
            <Select
              label={S.historyYear}
              width={84}
              value={String(shownYear)}
              options={reach.years.map((y) => ({ value: String(y), label: String(y) }))}
              onChange={(y) => setOffset(offsetForYear(today, Number(y), reach.maxOffset))}
            />
          </span>
        )}
        <span className={u.pager}>
          {offset !== 0 && (
            <button
              type="button"
              className={`${u.outBtn} ${u.todayBtn}`}
              data-added="h21-today"
              onClick={goToday}
              title={S.backToToday}
            >
              {S.today}
            </button>
          )}
          <button
            type="button"
            className={u.outBtn}
            disabled={!canBack}
            onClick={() => setOffset((o) => o + 1)}
            aria-label={S.earlier}
            title={S.earlier}
          >
            <Icon name="chevronLeft" size={14} />
          </button>
          <button
            type="button"
            className={u.outBtn}
            disabled={offset === 0}
            onClick={() => setOffset((o) => o - 1)}
            aria-label={S.later}
            title={S.later}
          >
            <Icon name="chevronRight" size={14} />
          </button>
        </span>
      </div>

      <div className={u.gridBlock}>
        <div className={u.gridWithInfo}>
          <Boxes
            days={days}
            metric={metric}
            selected={selected}
            onSelect={setSelected}
            onHover={setHovered}
          />
          <DayInfo s={dayView(day, today, parseDay(shownKey))} hovering={hovered != null} />
        </div>
      </div>

      <div className={u.below}>
        <div className={u.summary}>
          <span>{R.accepted(<b key="n">{sum.solved}</b>)}</span>
          <span className={u.sep} />
          <span>{R.practised(<b key="t">{hm(sum.minutes)}</b>)}</span>
          <span className={u.sep} />
          <span>{R.activeDays(<b key="n">{sum.active}</b>, sum.active)}</span>
        </div>
        <span className={u.grow} />
        <div
          className={u.legend}
          title={
            metric === 'solved' ? 'Boxes: accepted problems per day' : 'Boxes: minutes practised per day'
          }
        >
          <span>{S.less}</span>
          {[0, 1, 2, 3, 4].map((l) => (
            <span key={l} className={u.key} data-l={l} />
          ))}
          <span>{S.more}</span>
        </div>
      </div>
    </div>
  );
}

/* Weeks as columns, days as rows (Saturday first), month labels, no weekday labels (FR-61) */
function Boxes({
  days,
  metric,
  selected,
  onSelect,
  onHover,
}: {
  days: readonly DayView[];
  metric: HistoryMetric;
  selected: string;
  onSelect: (k: string) => void;
  onHover: (k: string | null) => void;
}) {
  const { weeks, monthLabels } = weekGrid(days);
  return (
    <div
      className={u.boxes}
      onMouseLeave={() => onHover(null)}
      style={{
        ['--c' as string]: `${CELL}px`,
        ['--g' as string]: `${GAP}px`,
        ['--n' as string]: weeks.length,
      }}
    >
      <div className={u.monthRow}>
        {monthLabels.map((m, i) => (
          <span key={i}>{m}</span>
        ))}
      </div>
      <div className={u.weeks}>
        {weeks.map((w, i) => (
          <div key={i} className={u.week}>
            {w.map((d, j) =>
              d ? (
                <button
                  key={d.key}
                  type="button"
                  className={u.cell}
                  data-l={d.future ? undefined : level(d, metric)}
                  data-future={d.future ? 'true' : undefined}
                  data-today={d.today ? 'true' : undefined}
                  aria-pressed={selected === d.key}
                  disabled={d.future}
                  onClick={() => onSelect(d.key)}
                  title={dayTip(d)}
                  aria-label={dayTip(d)}
                  onMouseEnter={() => onHover(d.key)}
                  onFocus={() => onHover(d.key)}
                />
              ) : (
                <span key={`x${j}`} className={u.blank} />
              ),
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* The day column: date, then Solved · Time · Avg each · With help · Deferred (FR-63) */
function DayInfo({ s, hovering }: { s: DayView; hovering: boolean }) {
  const solved = s.solved + s.helped;
  const avg = solved ? Math.round(s.solvedMinutes / solved) : 0;
  const date = `${s.date.getDate()} ${MONTHS[s.date.getMonth()]}`;
  const rest = !solved && !s.deferred && !s.minutes;
  return (
    <aside className={u.info} aria-live="polite" data-hover={hovering ? 'true' : undefined}>
      <div className={u.infoHead}>
        <b>{s.today ? M.todayDate(date) : `${DOW[dowIdx(s.date)]} ${date}`}</b>
      </div>
      {rest ? (
        <div className={u.infoRest}>{s.future ? S.notYet : s.today ? S.nothingYetToday : S.restDay}</div>
      ) : (
        <dl className={u.infoRows}>
          <div>
            <dt>{S.solved}</dt>
            <dd>{solved}</dd>
          </div>
          <div>
            <dt>{S.time}</dt>
            <dd>{hm(s.minutes)}</dd>
          </div>
          <div>
            <dt>{S.avgEach}</dt>
            <dd>{solved ? M.minutes(avg) : '–'}</dd>
          </div>
          <div>
            <dt>{S.withHelp}</dt>
            <dd>{s.helped}</dd>
          </div>
          <div>
            <dt>{S.deferred}</dt>
            <dd>{s.deferred}</dd>
          </div>
        </dl>
      )}
    </aside>
  );
}
