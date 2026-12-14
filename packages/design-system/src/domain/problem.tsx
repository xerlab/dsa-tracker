/** Tag, ProblemTitle and SessionTimer, ported from prototype/src/design-system/domain/problem.tsx. */
import { formatDuration, spokenDuration } from '@dsa/core';
import type { ReactNode } from 'react';
import { Icon, type IconName } from '../icons/Icon';
import s from './problem.module.css';

export type TagTone = 'neutral' | 'acc' | 'ok' | 'attention' | 'outline';

export function Tag({
  children,
  tone = 'neutral',
  icon,
  title,
}: {
  children: ReactNode;
  tone?: TagTone;
  icon?: IconName;
  title?: string;
}) {
  return (
    <span className={s.tag} data-tone={tone} title={title}>
      {icon && <Icon name={icon} size={12} />}
      {children}
    </span>
  );
}

export type ProblemKind = 'knowledge' | 'knowledge_hard' | 'easier';

/** The sheet's row colours as explicit labels (author's legend); the sheet's pastels are not copied. */
export const kindMeta: Record<ProblemKind, { label: string; title: string }> = {
  knowledge: {
    label: 'Knowledge',
    title: 'Basic knowledge problem on the lesson you just watched — don’t skip',
  },
  knowledge_hard: {
    label: 'Knowledge+',
    title: 'Harder knowledge problem on an earlier lesson — don’t skip',
  },
  easier: { label: 'Easier', title: 'Easier than this level, mixed in on purpose — don’t skip' },
};

export function KindTag({ kind }: { kind: ProblemKind | null }) {
  if (!kind) return null;
  const m = kindMeta[kind];
  return (
    <Tag tone="outline" title={m.title}>
      {m.label}
    </Tag>
  );
}

export interface ProblemTitleProps {
  name: string;
  judge: string;
  level: string;
  /** Topic label; null shows "no category". */
  topic: string | null;
  cfRating: number | null;
  difficulty: number | null;
  /** Blind practice: hide the category. */
  blind?: boolean;
  onOpen?: () => void;
  /** Inline items after the title (the Easier tag, "helped", the video button). */
  badges?: ReactNode;
  /** Appended to the subtitle after a "·" (the inline knowledge marker). */
  subExtra?: ReactNode;
}

/** Title 16/22 500 + subtitle "category · CF rating · judge · level"; difficulty in the level tooltip. */
export function ProblemTitle({
  name,
  judge,
  level,
  topic,
  cfRating,
  difficulty,
  blind,
  onOpen,
  badges,
  subExtra,
}: ProblemTitleProps) {
  const parts: ReactNode[] = [
    blind ? (
      <span key="t" className={`${s.muted} ${s.part}`}>
        <Icon name="blind" size={12} /> topic hidden
      </span>
    ) : topic ? (
      <span key="t">{topic}</span>
    ) : (
      <span key="t" className={s.muted}>
        no category
      </span>
    ),
    cfRating ? (
      <span key="r" className="ds-tabular" title="Codeforces problem rating">
        {cfRating}
      </span>
    ) : null,
    <span key="j">{judge}</span>,
    <span
      key="l"
      title={
        difficulty != null
          ? `Sheet level ${level} · author’s difficulty ${difficulty}/10`
          : `Sheet level ${level}`
      }
    >
      {level}
    </span>,
    subExtra ? (
      <span key="x" className={s.part}>
        {subExtra}
      </span>
    ) : null,
  ].filter(Boolean);
  return (
    <div className={s.titleBlock}>
      <div className={s.titleLine}>
        <button
          type="button"
          className={s.title}
          onClick={onOpen}
          title={`${name} — open on ${judge} (does not start the timer)`}
        >
          {name}
        </button>
        {badges}
      </div>
      <div className={s.subtitle}>
        {parts.map((p, i) => (
          <span key={i} style={{ display: 'contents' }}>
            {i > 0 && <span className={s.sep}>·</span>}
            {p}
          </span>
        ))}
      </div>
    </div>
  );
}

/** ⏱ icon + H:MM:SS in fg3, tabular numbers. */
export function SessionTimer({ seconds, running }: { seconds: number; running?: boolean }) {
  return (
    <span
      className={s.session}
      title={`Practice session: ${spokenDuration(seconds)}${running ? '' : ' (paused)'}`}
    >
      <Icon name="clock" size={12} />
      <span className="ds-ltr-isolate">{formatDuration(seconds, { forceHours: true })}</span>
    </span>
  );
}
