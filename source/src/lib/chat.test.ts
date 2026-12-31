import { describe, expect, it } from 'vitest';
import { events, recent, type Turn } from './chat';

describe('coach chat', () => {
  it('sends only the latest turns, starting from the person', () => {
    const turns: Turn[] = Array.from({ length: 21 }, (_, i) => ({ role: i % 2 ? 'coach' : 'user', text: `${i}` }));
    const sent = recent(turns);
    expect(sent[0].role).toBe('user');
    expect(sent.at(-1)!.text).toBe('20');
    expect(sent.length).toBeLessThanOrEqual(16);
  });
  it('reads events split across chunks', async () => {
    const chunks = ['data: {"a":', '1}\r\n\r\nevent: x\ndata: {"a":2}\n', 'data: [DONE]\ndata: {"a":3}'];
    const body = new ReadableStream<Uint8Array>({ start(c) { chunks.forEach((x) => c.enqueue(new TextEncoder().encode(x))); c.close(); } });
    const seen: number[] = [];
    await events(body, (d) => seen.push(d.a));
    expect(seen).toEqual([1, 2, 3]);
  });
});
