/**
 * The UI's estimate of the backend clock between syncs. Rust owns time (architecture.md §2 rule 2):
 * every recorded event carries Rust's stamp. For display only, the card extrapolates from the last
 * stamp with the page's monotonic clock and re-syncs regularly. Nothing here is ever persisted.
 */
import { formatWall, type Stamp } from '@dsa/core';

/** Minutes east of UTC from an ISO-8601 wall time ("+02:00", "-05:30", "Z"). */
export function offsetMinutes(wall: string): number {
  const m = /([+-])(\d\d):(\d\d)$/.exec(wall);
  if (!m) return 0;
  const v = Number(m[2]) * 60 + Number(m[3]);
  return m[1] === '-' ? -v : v;
}

export class LiveClock {
  private base: Stamp;
  private basePerf: number;
  constructor(
    base: Stamp,
    private readonly perf: () => number = () => performance.now(),
  ) {
    this.base = base;
    this.basePerf = perf();
  }
  sync(stamp: Stamp) {
    this.base = stamp;
    this.basePerf = this.perf();
  }
  now(): Stamp {
    const d = Math.max(0, Math.round(this.perf() - this.basePerf));
    return {
      wall: formatWall(Date.parse(this.base.wall) + d, offsetMinutes(this.base.wall)),
      monoMs: this.base.monoMs + d,
      bootId: this.base.bootId,
    };
  }
}
