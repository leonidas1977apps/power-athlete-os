import { describe, expect, it, vi } from 'vitest';
import { openWithRetry } from './dbGuard';
import { pendingSeed } from '../db';

describe('opening the database', () => {
  it('drops an open that never answers and asks again', async () => {
    vi.useFakeTimers();
    const open = vi.fn().mockReturnValueOnce(new Promise(() => {})).mockResolvedValue(undefined);
    const drop = vi.fn();
    const done = openWithRetry(open, drop, 1000, 3);
    await vi.advanceTimersByTimeAsync(1000);
    await done;
    expect(open).toHaveBeenCalledTimes(2);
    expect(drop).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
  it('reports a real failure', async () => {
    await expect(openWithRetry(() => Promise.reject(new Error('blocked by browser')), () => {})).rejects.toThrow('blocked by browser');
  });
});

describe('start-up writes', () => {
  it('has nothing left to write once applied', () => {
    const first = pendingSeed(new Map());
    expect(first.labs).toBe(true);
    const stored = new Map(first.rows.map((r) => [r.key, structuredClone(r.value)]));
    expect(pendingSeed(stored)).toEqual({ rows: [], labs: false });
  });
});
