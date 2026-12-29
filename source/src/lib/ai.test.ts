import { describe, expect, it } from 'vitest';
import { geminiSchema, geminiText, openAIText } from './ai';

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
