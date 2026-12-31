// Claude, through Anthropic's own library. Loaded only when Claude is the chosen service and a feature is used.
import Anthropic from '@anthropic-ai/sdk';
import { getKey, getModel } from './aiSettings';
import { tooLong, type Options, type Part, type Schema } from './ai';

const block = (p: Part): Anthropic.Beta.BetaContentBlockParam => {
  if (p.type === 'text') return p;
  if (p.type === 'pdf') return { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: p.data } };
  return { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: p.data } };
};

/** One request, with the reply's text returned. Failures become messages a person can act on. */
export async function askClaude(parts: Part[], schema?: Schema, { limitMs, quick }: Options = {}): Promise<string> {
  const model = getModel();
  // The key is the user's own, typed on their own device, so a direct browser call is intended.
  const client = new Anthropic({ apiKey: getKey(), dangerouslyAllowBrowser: true });
  // A declined request is retried on another model. The small Haiku model has no such option.
  const fallback = model === 'claude-haiku-5-5' ? {} : { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const };
  try {
    const response = await client.beta.messages.stream({
      ...fallback,
      model,
      max_tokens: 16000,
      output_config: { effort: quick ? 'low' : 'medium', ...(schema && { format: { type: 'json_schema' as const, schema } }) },
      messages: [{ role: 'user', content: parts.map(block) }],
    }, limitMs ? { signal: AbortSignal.timeout(limitMs) } : undefined).finalMessage();
    if (response.stop_reason === 'refusal') throw new Error('The service declined this request.');
    if (response.stop_reason !== 'end_turn') throw new Error('The reply did not finish. Try again, with less at once.');
    return response.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
  } catch (e) {
    if (limitMs && e instanceof Anthropic.APIUserAbortError) throw tooLong(limitMs);
    if (e instanceof Anthropic.AuthenticationError) throw new Error('That API key was not accepted. Check it in your account.');
    if (e instanceof Anthropic.PermissionDeniedError) throw new Error('Your API account is not allowed to use this model. Pick another in your account.');
    if (e instanceof Anthropic.RateLimitError) throw new Error('The service is rate limiting you, or your spend limit is reached.');
    if (e instanceof Anthropic.APIConnectionError) throw new Error('Could not reach the service. Check your connection.');
    if (e instanceof Anthropic.APIError && (e.status ?? 0) >= 500) throw new Error('Anthropic is very busy right now. Your key and figures are fine. Try again in a few minutes.');
    if (e instanceof Anthropic.APIError) throw new Error(`The service returned an error (${e.status}). ${e.message}`.slice(0, 200));
    throw e;
  }
}
