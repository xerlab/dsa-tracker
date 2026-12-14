/**
 * The prototype's sample history, made consistent with its card for the visual tools (P6.7).
 * In the prototype, the three problems of today's plan (UVA 10168, CF515-D2-C, CF437-D2-B) are also
 * accepted in the sample history (16, 23 and 25 Nov), while its card shows them fresh: the simulator and
 * the history are separate. The app has one source of progress (BR-15), so a Ready card for an accepted
 * problem cannot exist; both sides of every comparison use the history without those three items.
 * tools/visual/vite.config.ts points the prototype's own `../data/history` imports here.
 */
import { history as sample, type HistDay } from '../../../prototype/src/data/history';

export type { HistDay, HistItem, Outcome } from '../../../prototype/src/data/history';

export const PLAN_CODES = ['UVA 10168', 'CF515-D2-C', 'CF437-D2-B'];

export const history: HistDay[] = sample
  .map((d) => ({ d: d.d, i: d.i.filter((it) => !PLAN_CODES.includes(it.c)) }))
  .filter((d) => d.i.length > 0);
