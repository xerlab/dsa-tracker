import { useEffect, useState, type ReactNode } from 'react';
import { Flyout, SegmentedControl, Switch, Button, Icon, TaskbarMock, formatDuration, type ThemeName } from '../design-system';
import { sampleProblems } from '../data/sample';
import { useAttemptSim, type SeqItem } from './useAttemptSim';
import { CardV3, type PhaseSize, type PhaseUI, type TitleSize, type ClockPlace, type NavStyle, type SubSecond, type ClockWeight, type KnowTag } from './v3';
import './clockFonts.css';
import type { CardModel, WatchStyle } from './parts';
import { HistoryPanel, type TodayLive, type InfoStyle } from './History';
import { ProblemsPanel, type ProblemsMode } from './Problems';
import { SettingsView, defaultSettings, type SettingsModel, type ChallengeScope } from './Settings';
import type { HistItem } from '../data/history';
import g from './page.module.css';

const byCode = (c: string) => sampleProblems.find((p) => p.code === c)!;
/* Three C1 problems. The sheet puts three "Watch –" videos right before this set. */
const C1_VIDEOS = [
  { title: 'Watch - Thinking - Concretely - Symbolically - Pictorially', url: 'https://www.youtube.com/watch?v=Tm_Vlkv4mOo' },
  { title: 'Watch - Thinking - Problem Constraints', url: 'https://www.youtube.com/watch?v=6Fx8T_NBA7Q' },
  { title: 'Watch - Number Theory - Primes', url: 'https://www.youtube.com/watch?v=VZBfW08ECgA' },
];
const SEQ: SeqItem[] = [
  { kind: 'problem', problem: byCode('UVA 10168'), watchFirst: C1_VIDEOS }, // UVa · no CF rating · has video · knowledge
  { kind: 'problem', problem: byCode('CF515-D2-C') }, // CF 1400 · has video
  { kind: 'problem', problem: byCode('CF437-D2-B') }, // CF 1500 · no video · easier
];

function Sec({ id, title, intro, children }: { id: string; title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className={g.section}>
      <header><h2>{title}</h2>{intro && <p>{intro}</p>}</header>
      {children}
    </section>
  );
}

export function Explore() {
  const [theme, setTheme] = useState<ThemeName>(() => (new URLSearchParams(location.search).get('theme') as ThemeName) || (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'));
  useEffect(() => { document.documentElement.dataset.theme = theme; document.body.style.background = 'var(--canvas)'; }, [theme]);
  const place: ClockPlace = 'right';
  const nav: NavStyle = 'outlined';
  const watch: WatchStyle = 'short';
  const subS: SubSecond = 'hundredths';
  const kt: KnowTag = 'inline';
  const ts: TitleSize = '16m';
  const [expanded, setExpanded] = useState(true);
  const info: InfoStyle = 'stack';
  const phaseUI: PhaseUI = 'bar';
  const phaseSize: PhaseSize = '28';
  const weight: ClockWeight = '200soft';
  const [challengeDraft, setChallengeDraft] = useState<ChallengeScope | undefined>();
  const [settingsOpen, setSettingsOpen] = useState(() => new URLSearchParams(location.search).has('settings'));
  const pMode = (new URLSearchParams(location.search).get('problems') as ProblemsMode) || 'level';
  const [countdown, setCountdown] = useState(true);
  const [blind, setBlind] = useState(false);
  const [speed, setSpeed] = useState<'1' | '10' | '60'>('1');
  const [settings, setSettings] = useState<SettingsModel>(defaultSettings);
  const sim = useAttemptSim(SEQ, { countdown, startIndex: 0, speed: Number(speed), problemMinutes: settings.session.problemMin, sheetPacing: settings.session.sheetPacing });

  const live: CardModel = {
    item: sim.item, cur: sim.cur, target: sim.target, targetFromSheet: settings.session.sheetPacing, session: sim.session, running: sim.running, flash: sim.flash,
    position: sim.position, acceptedToday: sim.acceptedToday, canPrev: sim.canPrev, canNext: sim.canNext, blind,
    goTo: sim.goTo, onResetTimer: sim.resetTimer, onPhase: sim.setPhase, itemStates: sim.itemStates, problemNames: sim.problemNames, index: sim.index,
    pendingVideos: sim.pendingVideos, allVideos: sim.item.watchFirst, watchStyle: watch, watchTotal: sim.watchTotal, onOpenVideo: sim.openVideo, onMarkWatched: sim.markWatched,
    onTimer: sim.onTimer, onAccept: sim.onAccept, onVideo: sim.onVideo, onPrev: sim.onPrev, onNext: sim.onNext,
    onMenu: (k) => {
      if (k === 'defer') sim.onNext();
      else if (k === 'unaccept') sim.onAccept();
      else if (k === 'assist') sim.toggleAssist();
      else if (k === 'reset') { sim.addTime(-sim.cur.elapsed); sim.logOnly('Attempt time reset to 0'); }
      else sim.logOnly({ resources: 'Opened solution links from the sheet row', copy: 'Copied problem link', remove: 'Removed from today’s plan (still in the sheet)' }[k] ?? k);
    },
  };

  // Keys 1–4 switch solving phase (no-op unless an attempt is running)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey) return;
      const ph = ({ '1': 'read', '2': 'think', '3': 'code', '4': 'debug' } as const)[e.key as '1' | '2' | '3' | '4'];
      if (ph) sim.setPhase(ph);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sim]);

  // Today's live activity feeds the history panel's "today" cell
  const todayLive: TodayLive = {
    accepted: sim.acceptedToday,
    attempted: sim.items.filter((it) => it.phase !== 'untouched').length,
    minutes: Math.floor(sim.session / 60),
    items: sim.items.flatMap((it, i): HistItem[] => {
      const pr = SEQ[i].problem;
      const t0 = (pr.tags[0] ?? '').toLowerCase();
      const base = { n: pr.name, c: pr.code, l: pr.level, m: Math.max(1, Math.round(it.elapsed / 60)), t: ({ impl: 'implementation', bf: 'brute force' } as Record<string, string>)[t0] ?? t0 };
      if (it.phase === 'accepted') return [{ ...base, o: it.assisted ? 'helped' : 'accepted' }];
      if (it.phase === 'deferred') return [{ ...base, o: 'deferred' }];
      return [];
    }),
  };

  // Taskbar pill mirrors the card (peripheral awareness, §24)
  const name = sim.item.problem.name;
  const t = sim.target;
  const over = t != null && sim.cur.elapsed > t;
  const clock = t != null ? formatDuration(over ? sim.cur.elapsed - t : t - sim.cur.elapsed) + (over ? ' over' : '') : formatDuration(sim.cur.elapsed);
  const pill = sim.running ? `${clock} · ${name}` : sim.cur.phase === 'paused' ? `Paused · ${name}` : `${sim.acceptedToday}/3 today`;

  return (
    <div className={`ds-root ${g.page}`}>
      <header className={g.top}>
        <div>
          <span className={g.eyebrow}>DSA Tracker · Actions Card · v9</span>
          <h1>Actions Card + Problems + History + Settings</h1>
          <p>New: Settings. Open them with the gear at the far right of the tray’s top row. Set a daily practice habit (time, length, days), how a session ends, and challenges such as “Graph in C1” with a deadline. Each challenge tracks its daily progress and sessions. The problem actions menu now uses a clipboard icon.</p>
        </div>
        <SegmentedControl label="Theme" value={theme} onChange={setTheme} options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} />
      </header>

      <Sec id="live" title="Prototype" intro="Before you start, the bottom line shows the next video the sheet puts before this problem. Click its title to open it. Hover the circle with the camera to see the check, and click it to mark the video watched. ▶ in the ring starts the problem, and the ✓ badge accepts it. Hover the small ring at the far right for session progress.">
        <div className={g.liveBar}>
          <label className={g.toggle}><Switch checked={blind} onChange={setBlind} label="Blind" /> Blind</label>
        </div>
        <div className={g.liveBar}>
          <span className={g.barLabel}>Time</span>
          <SegmentedControl label="Speed" value={speed} onChange={setSpeed} options={[{ value: '1', label: '1×' }, { value: '10', label: '10×' }, { value: '60', label: '60×' }]} />
          <Button variant="subtle" icon="add" onClick={() => sim.addTime(600)}>10 min</Button>
          <span className={g.barLabel}>Judge</span>
          <Button variant="subtle" icon="warning" onClick={sim.simulateVerdict}>Simulate WA</Button>
          <span style={{ flex: 1 }} />
          <Button variant="subtle" icon="reset" onClick={sim.reset}>Reset</Button>
        </div>
        <div className={g.liveStage}>
          <div className={g.trayCol}>
            <Flyout>{settingsOpen ? <SettingsView value={settings} onChange={setSettings} openChallenge={challengeDraft} onClose={() => { setSettingsOpen(false); setChallengeDraft(undefined); }} theme={theme} onTheme={setTheme} /> : <CardV3 m={live} place={place} nav={nav} sub={subS} weight={weight} knowTag={kt} titleSize={ts} theme={theme} onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))} expanded={expanded} onToggleExpand={() => setExpanded((e) => !e)} upper={<><ProblemsPanel live={todayLive} currentCode={sim.item.problem.code} initialMode={pMode === 'learn' as string ? 'level' : pMode} initialArea={(pMode as string) === 'learn' ? 'learn' : 'practice'} palette={settings.palette} challenges={settings.challenges} onChallenge={(sc) => { setChallengeDraft(sc); setSettingsOpen(true); }} /><div className={g.upperDivider} /><HistoryPanel live={todayLive} info={info} /></>} onOpenSettings={() => { setChallengeDraft(undefined); setSettingsOpen(true); }} phaseUI={phaseUI} phaseSize={phaseSize} onToggleMode={() => { setCountdown((c) => !c); sim.logOnly(countdown ? 'Switched to stopwatch (display only, time kept)' : 'Switched to countdown (display only, time kept)'); }} />}</Flyout>
            <TaskbarMock icon={sim.running ? 'timer' : undefined} pill={pill} clock="7:42 PM" date="07/12/2026" />
          </div>
          <div className={g.log}>
            <span className={g.logTitle}>Recorded</span>
            {sim.log.length === 0 && <span className={g.logEmpty}>Nothing yet. Each action you take shows up here as the app would store it.</span>}
            {sim.log.map((l, i) => <span key={i} className={g.logRow}><em>{l.t}</em>{l.text}</span>)}
          </div>
        </div>
      </Sec>

      <Sec id="rules" title="What each action does" intro="These rules are the same in all three structures.">
        <table className={g.rules}>
          <thead><tr><th>You do</th><th>In this situation</th><th>What happens / is recorded</th></tr></thead>
          <tbody>
            <tr><td>▶ ring (beside title)</td><td>Ready / deferred</td><td>Starts or resumes the attempt, then opens the judge. The clock says “starting…” and the status line says “Tracking started”.</td></tr>
            <tr><td>Ring ❚❚ / ▶</td><td>Running / paused</td><td>Pause or resume. You stay on this problem.</td></tr>
            <tr><td>↺ beside the clock</td><td>Started, not accepted</td><td>Resets the timer: the problem goes back to Ready and that time is removed from the attempt and the session. “Timer reset · Undo” in the bottom line.</td></tr>
            <tr><td>Title</td><td>Any</td><td>Opens the problem only. Never starts or resets timing.</td></tr>
            <tr><td>› or ‹</td><td>Attempt has time, not accepted</td><td><b>Defer.</b> Time is kept and there’s no dialog. The status line offers Undo for 6 s.</td></tr>
            <tr><td>›</td><td>Untouched</td><td><b>Skip.</b> Nothing is recorded.</td></tr>
            <tr><td>✓ badge on ring</td><td>Problem</td><td>Accepted: the badge fills green, and after a short beat the card moves to the next problem in Ready state. Its timer doesn’t start. The bottom line says “… accepted · 35 min · Undo”; Undo returns to the problem, paused.</td></tr>
            <tr><td>Video icon (beside name)</td><td>Problem has a video</td><td>Opens it and marks the attempt as helped, with Undo.</td></tr>
            <tr><td>Hourglass / stopwatch icon (top row)</td><td>Before acceptance</td><td>Switches the clock between time left and time elapsed. Recorded time never changes. Locked once accepted.</td></tr>
            <tr><td>Nothing</td><td>Countdown passes the target</td><td>The clock turns rose, counts the time past the target and says “over target”. No “+” sign. Nothing ends.</td></tr>
            <tr><td>Video title / ✓ Watched</td><td>Bottom line, before starting</td><td>Opens the sheet’s “Watch –” video, or marks it watched and shows the next one. The line goes back to normal status once all are watched or the problem is started.</td></tr>
          </tbody>
        </table>
      </Sec>

      <footer className={g.foot}><Icon name="info" size={12} /> Problems are real rows from Junior Training Sheet V7.0. Codeforces ratings (515C 1400, 437B 1500) come from Codeforces; UVa problems have none. In the app they would load from the Codeforces API and be cached.</footer>
    </div>
  );
}
