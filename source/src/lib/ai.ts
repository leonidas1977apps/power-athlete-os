// The one way anything is sent to an AI service. Loaded only when a feature is used.
import { PROVIDERS, getKey, getModel, getProvider, provider } from './aiSettings';
import { ATTEMPT_MS } from './aiLimits';

export type Part = { type: 'text'; text: string } | { type: 'image' | 'pdf'; data: string };
export type Schema = Record<string, unknown>;

export interface Options {
  /** Told what is happening while a busy service is being tried again. */
  onStatus?: (text: string) => void;
  /** Told which model actually answered, which is not always the one chosen. */
  onModel?: (id: string) => void;
  /** The most the whole thing may take, retries and all. */
  limitMs?: number;
  /** Ask for less deliberation, where a quick answer matters more than a long one. */
  quick?: boolean;
}

export const tooLong = (ms: number) => new Error(`This took longer than ${Math.round(ms / 1000)} seconds, so it was stopped. Your key and figures are fine. Try again in a few minutes.`);

/** The service is up but cannot take the request just now, so asking again is worth it. */
export class Busy extends Error {}

/** How long to wait before each further go at the chosen model. */
export const WAITS = [2000, 6000];
const PATIENCE_MS = 120_000;
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

/**
 * Tries the first model again after a pause, then each of the others once.
 * Anything other than a busy service is passed straight on.
 */
export async function persist(models: string[], run: (model: string, patience: number) => Promise<string>, { onStatus, onModel, limitMs }: Options = {}, wait = pause): Promise<string> {
  const until = limitMs ? Date.now() + limitMs : Infinity;
  const goes = [models[0], ...WAITS.map(() => models[0]), ...models.slice(1)];
  for (let i = 0; i < goes.length; i++) {
    try {
      const reply = await run(goes[i], limitMs ? Math.max(1, Math.min(ATTEMPT_MS, until - Date.now())) : PATIENCE_MS);
      onModel?.(goes[i]);
      return reply;
    } catch (e) {
      if (!(e instanceof Busy)) throw e;
      // Not worth another go with only a few seconds left.
      if (until - Date.now() < 8000) throw tooLong(limitMs!);
      if (i === goes.length - 1) break;
      const other = goes[i + 1] !== goes[i];
      onStatus?.(other ? 'Still busy. Trying a second model…' : `The service is busy. Trying again (${i + 2})…`);
      await wait(other ? 1000 : WAITS[i] + Math.random() * 500);
    }
  }
  throw new Busy(`${provider().company} is very busy right now. Your key and figures are fine. Try again in a few minutes.`);
}

/** One request to whichever service is chosen, returning the reply's text. */
export async function askAI(parts: Part[], schema?: Schema, options: Options = {}): Promise<string> {
  const which = getProvider();
  // Claude's own library already retries a busy service.
  if (which === 'anthropic') {
    const reply = await (await import('./claude')).askClaude(parts, schema, options);
    options.onModel?.(getModel());
    return reply;
  }
  const chosen = getModel();
  // Google's models fill up separately, so another of them is often free when one is not.
  const models = which === 'gemini' ? [chosen, ...PROVIDERS.gemini.models.map((m) => m.id).filter((id) => id !== chosen)] : [chosen];
  return persist(models, (model, patience) => (which === 'gemini' ? askGemini : askOpenAI)(model, parts, schema, { patience, ...options }), options);
}

interface Attempt extends Options { patience: number }

async function post(url: string, headers: Record<string, string>, body: unknown, { patience, limitMs }: Attempt): Promise<any> {
  let response: Response;
  try {
    response = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(patience) });
  } catch (e) {
    // Within a limit, a slow attempt is worth another go while there is time left.
    if ((e as Error).name === 'TimeoutError') throw limitMs ? new Busy('The service is slow just now.') : new Error('The service took too long to reply. Try again.');
    throw new Error('Could not reach the service. Check your connection.');
  }
  const reply = await response.json().catch(() => null);
  if (response.ok && reply) return reply;
  throw refusal(response.status, reply);
}

/** A refusal that asking another way might get past. */
export class Refused extends Error {}

/** Turns an error reply into words a person can act on, keeping what the service itself said. */
export function refusal(status: number, reply: any): Error {
  const error = (Array.isArray(reply) ? reply[0] : reply)?.error;
  const said: string = error?.message ? ` ${provider().company} says: ${error.message}` : '';
  const make = (text: string, Kind: ErrorConstructor = Error) => new Kind(`${text}${said}`.slice(0, 320));
  if (status === 401 || /api key not valid|incorrect api key/i.test(said)) return make('That API key was not accepted. Make a new one and save it in your account, under AI features.');
  if (status === 403) return make('Your API account is not allowed to do this. Check the key and billing, or pick another model in your account.');
  if (status === 404) return make(`${provider().company} does not offer that model to your account. Pick another in your account.`);
  if (status === 429) return make('The service is rate limiting you, or your credit or spend limit is used up.');
  if ([500, 502, 503, 504, 529].includes(status)) return new Busy(`The service is busy (${status}).`);
  return make(`The service returned an error (${status}).`, Refused as ErrorConstructor);
}

const unfinished = 'The reply did not finish. Try again, with less at once.';
const declined = 'The service declined this request.';

/** Gemini writes "a number or nothing" as a list of types rather than a choice of schemas. */
export function geminiSchema(s: unknown): unknown {
  if (Array.isArray(s)) return s.map(geminiSchema);
  if (!s || typeof s !== 'object') return s;
  const o = s as Record<string, unknown>;
  const choices = o.anyOf as { type?: unknown }[] | undefined;
  if (choices?.every((c) => typeof c.type === 'string' && Object.keys(c).length === 1)) return { type: choices.map((c) => c.type) };
  return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, geminiSchema(v)]));
}

export function geminiText(reply: any): string {
  const first = reply?.candidates?.[0];
  if (reply?.promptFeedback?.blockReason || ['SAFETY', 'PROHIBITED_CONTENT', 'RECITATION', 'BLOCKLIST'].includes(first?.finishReason)) throw new Error(declined);
  if (first?.finishReason !== 'STOP') throw new Error(unfinished);
  return (first.content?.parts ?? []).filter((p: any) => !p.thought).map((p: any) => p.text ?? '').join('');
}

async function askGemini(model: string, parts: Part[], schema: Schema | undefined, attempt: Attempt) {
  const content = parts.map((p) => (p.type === 'text' ? { text: p.text } : { inline_data: { mime_type: p.type === 'pdf' ? 'application/pdf' : 'image/jpeg', data: p.data } }));
  // The key goes in a header, never in the address.
  return geminiText(await post(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { 'x-goog-api-key': getKey() }, {
    contents: [{ role: 'user', parts: content }],
    ...((schema || attempt.quick) && { generationConfig: { ...(schema && { responseMimeType: 'application/json', responseJsonSchema: geminiSchema(schema) }), ...(attempt.quick && { thinkingConfig: { thinkingLevel: 'low' } }) } }),
  }, attempt));
}

export function openAIText(reply: any): string {
  const content: any[] = (reply?.output ?? []).flatMap((o: any) => (o.type === 'message' ? (o.content ?? []) : []));
  if (content.some((c) => c.type === 'refusal')) throw new Error(declined);
  if (reply?.status !== 'completed') throw new Error(unfinished);
  return content.map((c) => (c.type === 'output_text' ? c.text : '')).join('');
}

async function askOpenAI(model: string, parts: Part[], schema: Schema | undefined, attempt: Attempt) {
  const content = parts.map((p) => {
    if (p.type === 'text') return { type: 'input_text', text: p.text };
    if (p.type === 'image') return { type: 'input_image', image_url: `data:image/jpeg;base64,${p.data}` };
    return { type: 'input_file', filename: 'document.pdf', file_data: `data:application/pdf;base64,${p.data}` };
  });
  return openAIText(await post('https://api.openai.com/v1/responses', { authorization: `Bearer ${getKey()}` }, {
    model,
    // Ask OpenAI not to keep the reply for later retrieval.
    store: false,
    input: [{ role: 'user', content }],
    ...(schema && { text: { format: { type: 'json_schema', name: 'result', strict: true, schema } } }),
    ...(attempt.quick && { reasoning: { effort: 'low' } }),
  }, attempt));
}
