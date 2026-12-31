// A conversation with whichever AI service is chosen, with the reply arriving as it is written.
import { Busy, persist, tooLong, type Options } from './ai';
import { getKey, getModel, getProvider, PROVIDERS, provider } from './aiSettings';
import { CHAT_LIMIT_MS } from './aiLimits';

export interface Turn { role: 'user' | 'coach'; text: string }

const RECENT = 16;
/** The latest turns, starting from something the person said. */
export function recent(turns: Turn[]): Turn[] {
  const tail = turns.slice(-RECENT);
  return tail.slice(Math.max(0, tail.findIndex((t) => t.role === 'user')));
}

/** Reads a server-sent event stream, handing each event's data over as it lands. */
export async function events(body: ReadableStream<Uint8Array>, on: (data: any) => void) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  const line = (text: string) => {
    if (!text.startsWith('data:')) return;
    const json = text.slice(5).trim();
    if (json && json !== '[DONE]') on(JSON.parse(json));
  };
  for (;;) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop()!;
    lines.forEach(line);
    if (done) return line(buffer);
  }
}

async function open(url: string, headers: Record<string, string>, body: unknown, signal: AbortSignal) {
  const response = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal });
  if (response.ok && response.body) return response.body;
  const detail: string = (await response.json().catch(() => null))?.error?.message ?? '';
  if (response.status === 401 || /api key not valid/i.test(detail)) throw new Error('That API key was not accepted. Check it under Plan.');
  if (response.status === 403) throw new Error('Your API account is not allowed to do this. Check the key and billing, or pick another model under Plan.');
  if (response.status === 404) throw new Error(`${provider().company} does not offer that model to your account. Pick another under Plan.`);
  if (response.status === 429) throw new Error('The service is rate limiting you, or your spend limit is reached.');
  if ([500, 502, 503, 504, 529].includes(response.status)) throw new Busy(`The service is busy (${response.status}).`);
  throw new Error(`The service returned an error (${response.status}). ${detail}`.slice(0, 200));
}

const unfinished = 'The reply did not finish. Ask again.';
const declined = 'The service declined this request.';

async function gemini(model: string, system: string, turns: Turn[], onText: (all: string) => void, signal: AbortSignal) {
  const body = await open(`https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`, { 'x-goog-api-key': getKey() }, {
    systemInstruction: { parts: [{ text: system }] },
    contents: turns.map((t) => ({ role: t.role === 'user' ? 'user' : 'model', parts: [{ text: t.text }] })),
    generationConfig: { thinkingConfig: { thinkingLevel: 'low' } },
  }, signal);
  let all = '', finish = '';
  await events(body, (chunk) => {
    if (chunk.promptFeedback?.blockReason) throw new Error(declined);
    const first = chunk.candidates?.[0];
    all += (first?.content?.parts ?? []).filter((p: any) => !p.thought).map((p: any) => p.text ?? '').join('');
    finish = first?.finishReason ?? finish;
    onText(all);
  });
  if (['SAFETY', 'PROHIBITED_CONTENT', 'RECITATION', 'BLOCKLIST'].includes(finish)) throw new Error(declined);
  if (finish !== 'STOP' || !all) throw new Error(unfinished);
  return all;
}

async function openai(model: string, system: string, turns: Turn[], onText: (all: string) => void, signal: AbortSignal) {
  const body = await open('https://api.openai.com/v1/responses', { authorization: `Bearer ${getKey()}` }, {
    model,
    store: false,
    stream: true,
    instructions: system,
    reasoning: { effort: 'low' },
    input: turns.map((t) => ({ role: t.role === 'user' ? 'user' : 'assistant', content: t.text })),
  }, signal);
  let all = '', done = false;
  await events(body, (e) => {
    if (e.type === 'response.output_text.delta') onText((all += e.delta));
    if (e.type === 'response.refusal.delta') throw new Error(declined);
    if (e.type === 'response.completed') done = true;
    if (e.type === 'error' || e.type === 'response.failed') throw new Error(`The service returned an error. ${e.message ?? e.response?.error?.message ?? ''}`.slice(0, 200));
  });
  if (!done || !all) throw new Error(unfinished);
  return all;
}

async function claude(system: string, turns: Turn[], onText: (all: string) => void) {
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  const model = getModel();
  // The key is the user's own, typed on their own device, so a direct browser call is intended.
  const client = new Anthropic({ apiKey: getKey(), dangerouslyAllowBrowser: true });
  // A declined request is retried on another model. The small Haiku model has no such option.
  const fallback = model === 'claude-haiku-5-5' ? {} : { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const };
  try {
    const stream = client.beta.messages.stream({
      ...fallback,
      model,
      max_tokens: 8000,
      system,
      output_config: { effort: 'low' },
      messages: turns.map((t) => ({ role: t.role === 'user' ? ('user' as const) : ('assistant' as const), content: t.text })),
    }, { signal: AbortSignal.timeout(CHAT_LIMIT_MS) });
    stream.on('text', (_delta, all) => onText(all));
    const response = await stream.finalMessage();
    if (response.stop_reason === 'refusal') throw new Error(declined);
    if (response.stop_reason !== 'end_turn') throw new Error(unfinished);
    return response.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
  } catch (e) {
    if (e instanceof Anthropic.APIUserAbortError) throw tooLong(CHAT_LIMIT_MS);
    if (e instanceof Anthropic.AuthenticationError) throw new Error('That API key was not accepted. Check it under Plan.');
    if (e instanceof Anthropic.PermissionDeniedError) throw new Error('Your API account is not allowed to use this model. Pick another under Plan.');
    if (e instanceof Anthropic.RateLimitError) throw new Error('The service is rate limiting you, or your spend limit is reached.');
    if (e instanceof Anthropic.APIConnectionError) throw new Error('Could not reach the service. Check your connection.');
    if (e instanceof Anthropic.APIError && (e.status ?? 0) >= 500) throw new Error('Anthropic is very busy right now. Your key and figures are fine. Try again in a few minutes.');
    if (e instanceof Anthropic.APIError) throw new Error(`The service returned an error (${e.status}). ${e.message}`.slice(0, 200));
    throw e;
  }
}

/** One answer to the conversation so far. `onText` is given everything written up to now. */
export async function askCoach(system: string, turns: Turn[], onText: (all: string) => void, options: Options = {}): Promise<string> {
  const which = getProvider();
  const tail = recent(turns);
  // Claude's own library already retries a busy service.
  if (which === 'anthropic') return claude(system, tail, onText);
  const chosen = getModel();
  const models = which === 'gemini' ? [chosen, ...PROVIDERS.gemini.models.map((m) => m.id).filter((id) => id !== chosen)] : [chosen];
  return persist(models, async (model, patience) => {
    try {
      return await (which === 'gemini' ? gemini : openai)(model, system, tail, onText, AbortSignal.timeout(patience));
    } catch (e) {
      if ((e as Error).name === 'TimeoutError') throw new Busy('The service is slow just now.');
      if (e instanceof TypeError) throw new Error('Could not reach the service. Check your connection.');
      throw e;
    }
  }, { ...options, limitMs: CHAT_LIMIT_MS });
}
