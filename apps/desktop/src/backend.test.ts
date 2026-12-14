import { describe, expect, it } from 'vitest';
import { memoryBackend } from './backend';

describe('memoryBackend (web fallback)', () => {
  it('accumulates only running time across pause/resume', async () => {
    let t = 0;
    const b = memoryBackend(() => t);
    expect((await b.getState()).status).toBe('ready');
    await b.toggle(); // start at 0
    t = 1500;
    expect((await b.toggle()).elapsedMs).toBe(1500); // pause
    t = 9000; // paused time is not counted
    expect((await b.getState()).elapsedMs).toBe(1500);
    await b.toggle(); // resume at 9000
    t = 9500;
    expect((await b.getState()).elapsedMs).toBe(2000);
  });
});
