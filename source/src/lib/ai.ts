// The one way anything is sent to an AI service. Loaded only when a feature is used.
import { getKey, getModel, getProvider, provider } from './aiSettings';

export type Part = { type: 'text'; text: string } | { type: 'image' | 'pdf'; data: string };
export type Schema = Record<string, unknown>;

/** One request to whichever service is chosen, returning the reply's text. */
export async function askAI(parts: Part[], schema?: Schema): Promise<string> {
  const which = getProvider();
  if (which === 'anthropic') return (await import('./claude')).askClaude(parts, schema);
  return which === 'gemini' ? askGemini(parts, schema) : askOpenAI(parts, schema);
}

async function post(url: string, headers: Record<string, string>, body: unknown): Promise<any> {
  let response: Response;
  try {
    response = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
  } catch {
    throw new Error('Could not reach the service. Check your connection.');
  }
  const reply = await response.json().catch(() => null);
  if (response.ok && reply) return reply;
  const detail: string = reply?.error?.message ?? '';
  if (response.status === 401 || /api key not valid/i.test(detail)) throw new Error('That API key was not accepted. Check it under Plan.');
  if (response.status === 403) throw new Error('Your API account is not allowed to do this. Check the key and billing, or pick another model under Plan.');
  if (response.status === 404) throw new Error(`${provider().company} does not offer that model to your account. Pick another under Plan.`);
  if (response.status === 429) throw new Error('The service is rate limiting you, or your spend limit is reached.');
  throw new Error(`The service returned an error (${response.status}). ${detail}`.slice(0, 200));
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

async function askGemini(parts: Part[], schema?: Schema) {
  const content = parts.map((p) => (p.type === 'text' ? { text: p.text } : { inline_data: { mime_type: p.type === 'pdf' ? 'application/pdf' : 'image/jpeg', data: p.data } }));
  // The key goes in a header, never in the address.
  return geminiText(await post(`https://generativelanguage.googleapis.com/v1beta/models/${getModel()}:generateContent`, { 'x-goog-api-key': getKey() }, {
    contents: [{ role: 'user', parts: content }],
    ...(schema && { generationConfig: { responseMimeType: 'application/json', responseJsonSchema: geminiSchema(schema) } }),
  }));
}

export function openAIText(reply: any): string {
  const content: any[] = (reply?.output ?? []).flatMap((o: any) => (o.type === 'message' ? (o.content ?? []) : []));
  if (content.some((c) => c.type === 'refusal')) throw new Error(declined);
  if (reply?.status !== 'completed') throw new Error(unfinished);
  return content.map((c) => (c.type === 'output_text' ? c.text : '')).join('');
}

async function askOpenAI(parts: Part[], schema?: Schema) {
  const content = parts.map((p) => {
    if (p.type === 'text') return { type: 'input_text', text: p.text };
    if (p.type === 'image') return { type: 'input_image', image_url: `data:image/jpeg;base64,${p.data}` };
    return { type: 'input_file', filename: 'document.pdf', file_data: `data:application/pdf;base64,${p.data}` };
  });
  return openAIText(await post('https://api.openai.com/v1/responses', { authorization: `Bearer ${getKey()}` }, {
    model: getModel(),
    // Ask OpenAI not to keep the reply for later retrieval.
    store: false,
    input: [{ role: 'user', content }],
    ...(schema && { text: { format: { type: 'json_schema', name: 'result', strict: true, schema } } }),
  }));
}
