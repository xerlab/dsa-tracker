/**
 * Upper area parity page (P6.7). `?impl=ours` renders the production Problems + History blocks,
 * `?impl=proto` the prototype's own ProblemsPanel + HistoryPanel, both from the prototype's sample data
 * (testing-strategy.md §2): its practice history (fixtureHistory.ts), today 2026-12-07 with nothing done yet, the card on
 * UVA 10168 and its two seeded challenges. tools/visual/upper.spec.ts drives both pages through the click
 * paths of tools/capture-screenshots.py and compares every shot. Development tool, never shipped.
 */
import { catalogFile } from '@dsa/catalog';
import { loadCatalog, type LevelId, type ProblemStatus } from '@dsa/core';
import { Flyout } from '@dsa/design-system';
import { UpperArea, type DayCounts, type ProblemRow, type RevisionRow } from '@dsa/ui';
import { createRoot } from 'react-dom/client';
import { history, PLAN_CODES } from './fixtureHistory';
import { sheetProblems } from '../../../prototype/src/data/problems';
import { HistoryPanel, type TodayLive } from '../../../prototype/src/explore/History';
import g from '../../../prototype/src/explore/page.module.css';
import { ProblemsPanel } from '../../../prototype/src/explore/Problems';
import { defaultSettings } from '../../../prototype/src/explore/Settings';
import './gallery.css';

const params = new URLSearchParams(location.search);
const theme = params.get('theme') === 'dark' ? 'dark' : 'light';
const impl = params.get('impl') === 'proto' ? 'proto' : 'ours';
document.documentElement.dataset.theme = theme;

const TODAY = '2026-12-07';
const CURRENT_CODE = PLAN_CODES[0]!;
const live: TodayLive = { accepted: 0, attempted: 0, minutes: 0, items: [] };

/* Our rows: the shipped catalog (same 1,158 rows in the same order as the prototype's extract) with the
   status and minutes the prototype derives from its sample history (Problems.tsx buildStatus). The 16
   names the importer cleaned (trailing spaces, HYPERLINK formulas) are taken from the prototype so hover
   lines compare like for like. */
function ourRows(): ProblemRow[] {
  const catalog = loadCatalog(catalogFile);
  const st = new Map<string, { o: ProblemStatus; m: number }>();
  for (const d of history)
    for (const it of d.i) {
      const prev = st.get(it.c);
      st.set(it.c, {
        o: prev && prev.o !== 'deferred' && it.o === 'deferred' ? prev.o : it.o,
        m: (prev?.m ?? 0) + it.m,
      });
    }
  return catalog.placements.map((p, idx) => {
    const prob = catalog.problem(p.problemId);
    const s = st.get(prob.code);
    return {
      i: p.globalSeq,
      problemId: p.problemId,
      name: sheetProblems[idx]![1],
      level: p.level,
      topic: prob.family,
      judge: prob.judge,
      subs: prob.subtopics,
      status: s?.o ?? 'todo',
      minutes: s?.m ?? 0,
      via: null,
      url: p.url,
    };
  });
}

/* H-19: the Revision tab from the same sample (not in the reference screenshots): deferred and helped
   rows, plus accepted ones that took over twice a 30 min target. */
function ourRevision(rows: readonly ProblemRow[]): RevisionRow[] {
  const seen = new Set<string>();
  const out: RevisionRow[] = [];
  for (const r of rows) {
    if (seen.has(r.problemId)) continue;
    seen.add(r.problemId);
    const reason =
      r.status === 'deferred'
        ? 'deferred'
        : r.status === 'helped'
          ? 'helped'
          : r.minutes > 60
            ? 'slow'
            : null;
    if (!reason) continue;
    out.push({
      problemId: r.problemId,
      name: r.name,
      level: r.level,
      topic: r.topic,
      reason,
      minutes: r.minutes,
      targetMin: 30,
      revisions: 0,
    });
  }
  return out;
}

const byDay = new Map(history.map((d) => [d.d, d.i]));
const day = (key: string): DayCounts => {
  const items = key === TODAY ? [] : (byDay.get(key) ?? []);
  return {
    solved: items.filter((i) => i.o === 'accepted').length,
    helped: items.filter((i) => i.o === 'helped').length,
    deferred: items.filter((i) => i.o === 'deferred').length,
    minutes: items.reduce((a, i) => a + i.m, 0),
    solvedMinutes: items.filter((i) => i.o !== 'deferred').reduce((a, i) => a + i.m, 0),
  };
};

function Ours() {
  const catalog = loadCatalog(catalogFile);
  const labels = new Map(catalog.topics.map((t) => [t.id, t.label]));
  const rows = ourRows();
  return (
    <UpperArea
      rows={rows}
      revision={ourRevision(rows)}
      topicLabel={(id) => labels.get(id) ?? id}
      currentProblemId={
        catalog.placements.find((p) => catalog.problem(p.problemId).code === CURRENT_CODE)!.problemId
      }
      palette="teal"
      challenges={defaultSettings.challenges.map((c) => ({
        kind: c.kind,
        level: (c.level ?? null) as LevelId | null,
        topic: c.topic ?? null,
      }))}
      today={TODAY}
      day={day}
      problemsMode="level"
      level="C1"
      historyMetric="solved"
      // H-21: ?firstDay=YYYY-MM-DD shows the year list (not in the reference screenshots)
      firstDay={params.get('firstDay')}
      onOpenProblem={() => {}}
      onSolveNow={() => {}}
    />
  );
}

function Proto() {
  return (
    <>
      <ProblemsPanel
        live={live}
        currentCode={CURRENT_CODE}
        initialMode="level"
        initialArea="practice"
        palette="teal"
        challenges={defaultSettings.challenges}
      />
      <div className={g.upperDivider} />
      <HistoryPanel live={live} info="stack" />
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <main className="ds-root" style={{ padding: 24 }}>
    <Flyout data-impl={impl} style={{ width: 640 }}>
      {impl === 'proto' ? <Proto /> : <Ours />}
    </Flyout>
  </main>,
);
