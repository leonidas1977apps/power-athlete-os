// Which AI service to use, and its key. Keys live in their own local storage entries so they never end up in a backup file.
export type Provider = 'anthropic' | 'gemini' | 'openai';

export const PROVIDERS: Record<Provider, { name: string; company: string; keyLabel: string; keyEntry: string; modelEntry: string; hint: string; /** How a key from this service usually begins. */ shape: RegExp; starts: string; article: string; models: { id: string; label: string }[] }> = {
  anthropic: {
    name: 'Claude', company: 'Anthropic', keyLabel: 'Anthropic API key', keyEntry: 'athlete-os:anthropic-key', modelEntry: 'athlete-os:photo-model',
    hint: 'From the Claude Console. A claude.ai subscription does not include one.',
    shape: /^sk-ant-/, starts: 'sk-ant-', article: 'a',
    models: [
      { id: 'claude-opus-5-6', label: 'Claude Opus 5.6 (most capable)' },
      { id: 'claude-sonnet-5-6', label: 'Claude Sonnet 5.6 (cheaper)' },
      { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5 (cheapest)' },
    ],
  },
  gemini: {
    name: 'Gemini', company: 'Google', keyLabel: 'Gemini API key', keyEntry: 'athlete-os:gemini-key', modelEntry: 'athlete-os:model-gemini',
    hint: 'From Google AI Studio. A Google AI Pro subscription does not include one. In the UK and Europe, Google\'s terms ask for a project with billing switched on.',
    shape: /^(AIza|AQ\.)/, starts: 'AIza or AQ', article: 'a',
    models: [
      { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (more capable)' },
      { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (cheaper)' },
    ],
  },
  openai: {
    name: 'ChatGPT (OpenAI)', company: 'OpenAI', keyLabel: 'OpenAI API key', keyEntry: 'athlete-os:openai-key', modelEntry: 'athlete-os:model-openai',
    hint: 'From the OpenAI developer platform. A ChatGPT subscription does not include one, and the API needs prepaid credit.',
    shape: /^sk-/, starts: 'sk-', article: 'an',
    models: [
      { id: 'gpt-6.2-sol', label: 'GPT-6.2 Sol (balanced)' },
      { id: 'gpt-6.3-astra', label: 'GPT-6.3 Astra (most capable, dearest)' },
      { id: 'gpt-6-luna', label: 'GPT-6 Luna (cheapest)' },
    ],
  },
};

const PROVIDER = 'athlete-os:ai-provider';

export const getProvider = (): Provider => {
  const p = localStorage.getItem(PROVIDER);
  return p === 'gemini' || p === 'openai' ? p : 'anthropic';
};
export const setProvider = (p: Provider) => localStorage.setItem(PROVIDER, p);
export const provider = () => PROVIDERS[getProvider()];

// Spaces, line breaks, quote marks and unseen characters often come along when a key is pasted.
const tidy = (k: string) => k.replace(/[\s\u200B-\u200D\uFEFF"'“”‘’]/g, '');
export const getKey = (p = getProvider()) => tidy(localStorage.getItem(PROVIDERS[p].keyEntry) ?? '');
export const setKey = (k: string, p = getProvider()) => (k ? localStorage.setItem(PROVIDERS[p].keyEntry, k) : localStorage.removeItem(PROVIDERS[p].keyEntry));
export const getModel = (p = getProvider()) => {
  const { models, modelEntry } = PROVIDERS[p];
  return models.find((m) => m.id === localStorage.getItem(modelEntry))?.id ?? models[0].id;
};
export const setModel = (id: string, p = getProvider()) => localStorage.setItem(PROVIDERS[p].modelEntry, id);
