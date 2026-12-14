/**
 * Component gallery and parity page (P2.5). Each case renders the production component ("ours") next to
 * the prototype's own component ("proto") with the same props, in the theme given by ?theme=light|dark.
 * tools/visual/parity.spec.ts screenshots both and compares them pixel by pixel.
 * This page is a development tool: it is not part of the app build.
 */
import * as D from '@dsa/design-system';
import { useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
// The prototype's design-system source, compiled by this page's Vite config (reference only, never shipped).
import * as PC from '../../../prototype/src/design-system/primitives/controls';
import * as PS from '../../../prototype/src/design-system/primitives/surfaces';
import * as PT from '../../../prototype/src/design-system/domain/TimerRing';
import * as PP from '../../../prototype/src/design-system/domain/problem';
import { Icon as PIcon } from '../../../prototype/src/design-system/icons/Icon';
import pp from '../../../prototype/src/explore/problems.module.css';
import pv from '../../../prototype/src/explore/v3.module.css';
import { cardCases } from './cardCases';
import './gallery.css';

const theme = new URLSearchParams(location.search).get('theme') === 'dark' ? 'dark' : 'light';
document.documentElement.dataset.theme = theme;

type Case = { id: string; title: string; ours: ReactNode; proto: ReactNode; open?: boolean };

const noop = () => {};

/** The prototype's IconSwitch is local to explore/Problems.tsx; this is its markup with its CSS. */
function ProtoIconSwitch<T extends string>({
  label,
  value,
  items,
}: {
  label: string;
  value: T;
  items: { value: T; icon: D.IconName; title: string }[];
}) {
  return (
    <span className={pp.iconSwitch} role="radiogroup" aria-label={label}>
      {items.map((it) => (
        <button
          key={it.value}
          type="button"
          role="radio"
          aria-checked={value === it.value}
          aria-label={it.title}
          title={it.title}
        >
          <PIcon name={it.icon} size={16} />
        </button>
      ))}
    </span>
  );
}

/** The approved clock as CardV3 sets it up: Manrope 200, ink --fg2, hundredths inline. */
function ProtoClock({ seconds, hundredths }: { seconds: number; hundredths: number }) {
  const style = {
    ['--font-digits' as string]: "'Manrope Variable', 'Manrope', sans-serif",
    ['--weight-light' as string]: 200,
    ['--clock-ink' as string]: 'var(--fg2)',
  };
  return (
    <span style={style}>
      <span className={pv.clockDigits}>
        <PT.TimeReadout seconds={seconds} tone="default" size={56} />
        <span
          className={pv.subInline}
          style={{ fontSize: Math.round(56 * 0.36), color: 'var(--faint)' }}
          aria-hidden="true"
        >
          .{String(hundredths).padStart(2, '0')}
        </span>
      </span>
    </span>
  );
}

const switchItems = {
  area: [
    { value: 'learn', icon: 'bookBulb', title: 'Learning' },
    { value: 'practice', icon: 'practicing', title: 'Practicing' },
  ],
  by: [
    { value: 'topic', icon: 'byTopic', title: 'By topic' },
    { value: 'level', icon: 'byLevel', title: 'By level' },
  ],
} as const satisfies Record<string, { value: string; icon: D.IconName; title: string }[]>;

const levelOptions = [
  { value: 'any', label: 'Any level' },
  { value: 'A', label: 'A', meta: '11 left' },
  { value: 'B', label: 'B', meta: 'Done', disabled: true },
  { value: 'C1', label: 'C1', meta: '162 left' },
];
const segOptions = [
  { value: 'habit', label: 'Daily habit' },
  { value: 'session', label: 'Session' },
  { value: 'challenges', label: 'Challenges' },
  { value: 'appearance', label: 'Appearance' },
];
const problem = {
  name: 'Vanya and Fence',
  judge: 'Codeforces',
  level: 'A' as const,
  topic: 'Ad hoc',
  cfRating: 800,
  difficulty: 0.5,
};
const titleVars = {
  ['--problem-title-size' as string]: '16px',
  ['--problem-title-lh' as string]: '22px',
  ['--problem-title-weight' as string]: 500,
};

function Stateful<T>({
  initial,
  children,
}: {
  initial: T;
  children: (v: T, set: (v: T) => void) => ReactNode;
}) {
  const [v, set] = useState(initial);
  return <>{children(v, set)}</>;
}

const ringStates = ['ready', 'running', 'paused', 'overtime', 'lesson'] as const;

const cases: Case[] = [
  {
    id: 'icon-buttons',
    title: 'IconButton: rest · on · disabled · outlined round 26',
    ours: (
      <>
        <D.IconButton icon="settings" label="Settings" />
        <D.IconButton icon="videoFilled" label="Video" on />
        <D.IconButton icon="chevronLeft" label="Previous" disabled />
        <D.IconButton icon="chevronRight" label="Next" size={26} round outline />
      </>
    ),
    proto: (
      <>
        <PC.IconButton icon="settings" label="Settings" />
        <PC.IconButton icon="videoFilled" label="Video" on />
        <PC.IconButton icon="chevronLeft" label="Previous" disabled />
        <PC.IconButton icon="chevronRight" label="Next" size={26} round outline />
      </>
    ),
  },
  {
    id: 'buttons',
    title: 'Button: accent · subtle · outline · text · disabled',
    ours: (
      <>
        <D.Button variant="accent">Start challenge</D.Button>
        <D.Button variant="subtle">Cancel</D.Button>
        <D.Button variant="outline" icon="trophy">
          Start challenge
        </D.Button>
        <D.Button variant="text">Done</D.Button>
        <D.Button variant="accent" disabled>
          Start
        </D.Button>
      </>
    ),
    proto: (
      <>
        <PC.Button variant="accent">Start challenge</PC.Button>
        <PC.Button variant="subtle">Cancel</PC.Button>
        <PC.Button variant="outline" icon="trophy">
          Start challenge
        </PC.Button>
        <PC.Button variant="text">Done</PC.Button>
        <PC.Button variant="accent" disabled>
          Start
        </PC.Button>
      </>
    ),
  },
  {
    id: 'segmented',
    title: 'SegmentedControl',
    ours: <D.SegmentedControl label="Section" value="session" onChange={noop} options={segOptions} />,
    proto: <PC.SegmentedControl label="Section" value="session" onChange={noop} options={segOptions} />,
  },
  {
    id: 'icon-switch',
    title: 'IconSwitch pairs (By topic / By level · Learning / Practicing)',
    ours: (
      <span>
        <D.IconSwitch label="Practise by" value="topic" onChange={noop} items={switchItems.by} />
        <D.IconSwitch
          label="Learning or practicing"
          value="practice"
          onChange={noop}
          items={switchItems.area}
        />
      </span>
    ),
    proto: (
      <span>
        <ProtoIconSwitch label="Practise by" value="topic" items={[...switchItems.by]} />
        <ProtoIconSwitch label="Learning or practicing" value="practice" items={[...switchItems.area]} />
      </span>
    ),
  },
  {
    id: 'switch',
    title: 'Switch: off · on · disabled',
    ours: (
      <>
        <D.Switch label="Off" checked={false} onChange={noop} />
        <D.Switch label="On" checked onChange={noop} />
        <D.Switch label="Disabled" checked onChange={noop} disabled />
      </>
    ),
    proto: (
      <>
        <PC.Switch label="Off" checked={false} onChange={noop} />
        <PC.Switch label="On" checked onChange={noop} />
        <PC.Switch label="Disabled" checked onChange={noop} disabled />
      </>
    ),
  },
  {
    id: 'stepper',
    title: 'Stepper (max reached)',
    ours: (
      <D.Stepper
        label="Length"
        value={90}
        min={30}
        max={90}
        step={15}
        onChange={noop}
        format={(v) => `1 h ${v - 60} min`}
      />
    ),
    proto: (
      <PC.Stepper
        label="Length"
        value={90}
        min={30}
        max={90}
        step={15}
        onChange={noop}
        format={(v) => `1 h ${v - 60} min`}
      />
    ),
  },
  {
    id: 'dots',
    title: 'Dot: solid · live · outline · pending · pulsing',
    ours: (
      <>
        <D.Dot />
        <D.Dot color="var(--live)" />
        <D.Dot variant="outline" />
        <D.Dot variant="pending" />
        <D.Dot color="var(--live)" pulse />
      </>
    ),
    proto: (
      <>
        <PC.Dot />
        <PC.Dot color="var(--live)" />
        <PC.Dot variant="outline" />
        <PC.Dot variant="pending" />
        <PC.Dot color="var(--live)" pulse />
      </>
    ),
  },
  {
    id: 'select',
    title: 'Select (closed)',
    ours: <D.Select label="Level" value="A" onChange={noop} options={levelOptions} />,
    proto: <PC.Select label="Level" value="A" onChange={noop} options={levelOptions} />,
  },
  {
    id: 'select-open',
    title: 'Select (open)',
    open: true,
    ours: (
      <Stateful initial="A">
        {(v, set) => <D.Select label="Level" value={v} onChange={set} options={levelOptions} />}
      </Stateful>
    ),
    proto: (
      <Stateful initial="A">
        {(v, set) => <PC.Select label="Level" value={v} onChange={set} options={levelOptions} />}
      </Stateful>
    ),
  },
  {
    id: 'time-select',
    title: 'TimeSelect (closed)',
    ours: <D.TimeSelect label="Reminder" value="20:00" onChange={noop} />,
    proto: <PC.TimeSelect label="Reminder" value="20:00" onChange={noop} />,
  },
  {
    id: 'time-select-open',
    title: 'TimeSelect (open)',
    open: true,
    ours: <D.TimeSelect label="Reminder" value="20:00" onChange={noop} />,
    proto: <PC.TimeSelect label="Reminder" value="20:00" onChange={noop} />,
  },
  {
    id: 'surfaces',
    title: 'Flyout · SettingRow · Divider',
    ours: (
      <D.Flyout style={{ width: 360 }}>
        <D.SettingRow label="Daily habit" hint="Pick the days you practise">
          <D.Switch label="Daily habit" checked onChange={noop} />
        </D.SettingRow>
        <D.SettingRow label="Session length">
          <D.Stepper label="Session length" value={60} onChange={noop} />
        </D.SettingRow>
        <D.Divider weak />
      </D.Flyout>
    ),
    proto: (
      <PS.Flyout style={{ width: 360 }}>
        <PS.SettingRow label="Daily habit" hint="Pick the days you practise">
          <PC.Switch label="Daily habit" checked onChange={noop} />
        </PS.SettingRow>
        <PS.SettingRow label="Session length">
          <PC.Stepper label="Session length" value={60} onChange={noop} />
        </PS.SettingRow>
        <PS.Divider weak />
      </PS.Flyout>
    ),
  },
  {
    id: 'tooltip',
    title: 'Tooltip (open)',
    ours: (
      <span style={{ paddingTop: 36, display: 'inline-flex' }}>
        <D.Tooltip open content="3 of 5 accepted">
          <D.IconButton icon="target" label="Session" />
        </D.Tooltip>
      </span>
    ),
    proto: (
      <span style={{ paddingTop: 36, display: 'inline-flex' }}>
        <PS.Tooltip open content="3 of 5 accepted">
          <PC.IconButton icon="target" label="Session" />
        </PS.Tooltip>
      </span>
    ),
  },
  {
    id: 'timer-rings',
    title: 'TimerRing 40 px, icon display: ready · running · paused · overtime · lesson',
    ours: (
      <>
        {ringStates.map((st) => (
          <D.TimerRing key={st} state={st} elapsed={st === 'overtime' ? 2000 : 450} target={1800} size={40} />
        ))}
      </>
    ),
    proto: (
      <>
        {ringStates.map((st) => (
          <PT.TimerRing
            key={st}
            display="icon"
            state={st}
            elapsed={st === 'overtime' ? 2000 : 450}
            target={1800}
            size={40}
          />
        ))}
      </>
    ),
  },
  {
    id: 'clock',
    title: 'Clock: Manrope 200 · 56 px · --fg2 · hundredths',
    ours: <D.Clock seconds={2398} hundredths={47} />,
    proto: <ProtoClock seconds={2398} hundredths={47} />,
  },
  {
    id: 'problem-title',
    title: 'ProblemTitle 16/22 500 + Easier tag',
    ours: (
      <div style={{ width: 420, display: 'flex' }}>
        <D.ProblemTitle {...problem} badges={<D.KindTag kind="easier" />} />
      </div>
    ),
    proto: (
      <div style={{ width: 420, display: 'flex', ...titleVars }}>
        <PP.ProblemTitle
          problem={{
            ...problem,
            code: 'CF677-D2-A',
            tags: ['Ad hoc'],
            quality: null,
            role: 'easier',
            videoUrl: null,
          }}
        />
      </div>
    ),
  },
  {
    id: 'tags',
    title: 'Tag tones · SessionTimer',
    ours: (
      <>
        <D.Tag>neutral</D.Tag>
        <D.Tag tone="acc">helped</D.Tag>
        <D.Tag tone="ok">ok</D.Tag>
        <D.Tag tone="attention">behind</D.Tag>
        <D.Tag tone="outline">Easier</D.Tag>
        <D.SessionTimer seconds={3725} />
      </>
    ),
    proto: (
      <>
        <PP.Tag>neutral</PP.Tag>
        <PP.Tag tone="acc">helped</PP.Tag>
        <PP.Tag tone="ok">ok</PP.Tag>
        <PP.Tag tone="attention">behind</PP.Tag>
        <PP.Tag tone="outline">Easier</PP.Tag>
        <PP.SessionTimer seconds={3725} />
      </>
    ),
  },
];
cases.push(...cardCases);

function Gallery() {
  return (
    <main className="ds-root gallery">
      <h1>
        Design system · {theme} <a href={`?theme=${theme === 'light' ? 'dark' : 'light'}`}>switch theme</a>
      </h1>
      {cases.map((c) => (
        <section key={c.id} data-case={c.id} data-open={c.open ? 'true' : undefined}>
          <h2>{c.title}</h2>
          <div className="pair">
            <div className="cell" data-impl="ours">
              {c.ours}
            </div>
            <div className="cell" data-impl="proto">
              {c.proto}
            </div>
          </div>
        </section>
      ))}
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<Gallery />);
