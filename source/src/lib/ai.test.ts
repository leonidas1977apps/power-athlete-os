import { describe, expect, it, vi } from 'vitest';
import { Busy, geminiSchema, geminiText, openAIText, persist } from './ai';

describe('other AI services', () => {
  it('rewrites "number or nothing" for Gemini, leaving the rest alone', () => {
    const schema = { type: 'object', properties: { value: { anyOf: [{ type: 'number' }, { type: 'null' }] }, name: { type: 'string' } } };
    expect(geminiSchema(schema)).toEqual({ type: 'object', properties: { value: { type: ['number', 'null'] }, name: { type: 'string' } } });
  });

  it('reads a finished reply and rejects a cut-off or declined one', () => {
    expect(geminiText({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'a' }, { text: 'b' }] } }] })).toBe('ab');
    expect(() => geminiText({ candidates: [{ finishReason: 'MAX_TOKENS' }] })).toThrow('did not finish');
    expect(openAIText({ status: 'completed', output: [{ type: 'reasoning' }, { type: 'message', content: [{ type: 'output_text', text: 'ok' }] }] })).toBe('ok');
    expect(() => openAIText({ status: 'completed', output: [{ type: 'message', content: [{ type: 'refusal', refusal: 'no' }] }] })).toThrow('declined');
    expect(() => openAIText({ status: 'incomplete', output: [] })).toThrow('did not finish');
  });
});

describe('a busy service', () => {
  const still = async () => {};
  const busyUntil = (good: number) => {
    const asked: string[] = [];
    return { asked, run: async (model: string) => { asked.push(model); if (asked.length < good) throw new Busy('busy'); return 'ok'; } };
  };

  it('tries the chosen model three times, then the other', async () => {
    const { asked, run } = busyUntil(4);
    let answered = '';
    await expect(persist(['a', 'b'], run, { onModel: (m) => { answered = m; } }, still)).resolves.toBe('ok');
    expect([asked, answered]).toEqual([['a', 'a', 'a', 'b'], 'b']);
  });

  it('gives up with a plain message', async () => {
    vi.stubGlobal('localStorage', { getItem: () => null });
    await expect(persist(['a'], busyUntil(99).run, {}, still)).rejects.toThrow('very busy');
    vi.unstubAllGlobals();
  });

  it('does not repeat other failures', async () => {
    let goes = 0;
    await expect(persist(['a', 'b'], async () => { goes++; throw new Error('bad key'); }, {}, still)).rejects.toThrow('bad key');
    expect(goes).toBe(1);
  });
});

describe('time limit', () => {
  it('stops trying once the limit is nearly spent', async () => {
    let now = 0;
    const clock = vi.spyOn(Date, 'now').mockImplementation(() => now);
    let goes = 0;
    const slow = () => { goes++; now += 45_000; return Promise.reject(new Busy('slow')); };
    await expect(persist(['a', 'b'], slow, { limitMs: 90_000 }, async () => {})).rejects.toThrow(/90 seconds/);
    expect(goes).toBe(2);
    clock.mockRestore();
  });
});
