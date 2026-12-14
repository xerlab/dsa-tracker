import type { ReactNode } from 'react';
import { AcceptIcon, AdaptivePrimary, CardClock, CardTimer, CardTitle, Divider, MoreMenu, Pager, SessionTimer, StatusLine, VideoButton, type CardModel } from './parts';
import { IconButton } from '../design-system';
import x from './explore.module.css';

export type OptionId = 'A' | 'B' | 'C';

/**
 * Shared skeleton (v2):
 *   [ring] 24:08 left ………………………… [actions]
 *   Problem title  [tag]
 *   category · CF rating · site · sheet level
 *   ─────────────────────────────────────────
 *   status …………………………………… [nav] · session
 */
function Shell({ m, actions, status }: { m: CardModel; actions: ReactNode; status: ReactNode }) {
  return (
    <section className={x.card} aria-label="Current problem">
      <div className={x.clockRow}>
        <CardTimer m={m} />
        <span className={x.clock}><CardClock m={m} /></span>
        <div className={x.cluster}>{actions}</div>
      </div>
      <div className={x.titleRow}>
        <CardTitle m={m} />
      </div>
      <div className={x.statusRow}>{status}</div>
    </section>
  );
}

/** A — everything on the clock row: ▶ ✓ │ ‹ › ⋯ */
export function CardA({ m }: { m: CardModel }) {
  return (
    <Shell
      m={m}
      actions={<>
        <VideoButton m={m} />
        <AcceptIcon m={m} />
        <Divider />
        <IconButton icon="chevronLeft" label="Previous" disabled={!m.canPrev} onClick={m.onPrev} />
        <IconButton icon="chevronRight" label="Next" on={(m.cur.phase === 'accepted' || m.cur.phase === 'watched') && m.canNext ? true : undefined} disabled={!m.canNext} onClick={m.onNext} />
        <MoreMenu m={m} />
      </>}
      status={<><StatusLine m={m} /><SessionTimer seconds={m.session} running={m.running} /></>}
    />
  );
}

/** B — outcome on the clock row (▶ ✓ ⋯), navigation in the status row (‹ 2 of 3 ›) */
export function CardB({ m }: { m: CardModel }) {
  return (
    <Shell
      m={m}
      actions={<><VideoButton m={m} /><AcceptIcon m={m} size={32} /><MoreMenu m={m} /></>}
      status={<><StatusLine m={m} /><Pager m={m} /><span className={x.dotSep} aria-hidden="true" /><SessionTimer seconds={m.session} running={m.running} /></>}
    />
  );
}

/** C — like B, but ✓ is a labelled button that becomes “Next ›” after acceptance */
export function CardC({ m }: { m: CardModel }) {
  return (
    <Shell
      m={m}
      actions={<><VideoButton m={m} /><MoreMenu m={m} /><span className={x.primarySlot}><AdaptivePrimary m={m} /></span></>}
      status={<><StatusLine m={m} /><Pager m={m} /><span className={x.dotSep} aria-hidden="true" /><SessionTimer seconds={m.session} running={m.running} /></>}
    />
  );
}

export const optionCards = { A: CardA, B: CardB, C: CardC } as const;
