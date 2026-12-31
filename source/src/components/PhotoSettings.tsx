import { useState } from 'react';
import { Button, Collapsible, Field, Segmented } from './ui';
import { PROVIDERS, getKey, getModel, getProvider, setKey, setModel, setProvider, type Provider } from '../lib/aiSettings';

/** Key and model for one service. Remounted when the service changes. */
export function Service({ which, onChange }: { which: Provider; onChange: () => void }) {
  const s = PROVIDERS[which];
  const [saved, setSaved] = useState(() => !!getKey(which));
  const [typed, setTyped] = useState('');
  const [model, pick] = useState(() => getModel(which));
  const store = (key: string) => { setKey(key, which); setSaved(!!key); onChange(); };
  return (
    <>
      <p className="text-sm">What you choose to send goes to {s.company} and is charged to your API account.</p>
      {saved ? (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-volt">✓ {s.keyLabel} saved on this device</p>
          <Button onClick={() => store('')}>Remove saved key</Button>
        </div>
      ) : (
        <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); store(typed.trim()); setTyped(''); }}>
          <Field label={s.keyLabel}><input type="password" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} /></Field>
          <p className="text-xs text-muted">{s.hint}</p>
          <Button variant="primary" type="submit" disabled={!typed.trim()}>Save key on this device</Button>
        </form>
      )}
      <Field label="Model">
        <select value={model} onChange={(e) => { setModel(e.target.value, which); pick(e.target.value); }}>
          {s.models.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
        </select>
      </Field>
    </>
  );
}

export default function PhotoSettings() {
  const [which, setWhich] = useState(getProvider);
  const [, refresh] = useState(0);
  return (
    <Collapsible info="photoAi" title="AI features" summary={getKey(which) ? `On, using ${PROVIDERS[which].name}` : 'Off: no key yet'}>
      <p className="text-sm">For photo estimates, reading documents and progress feedback. Choose a service and use your own key.</p>
      <Segmented label="AI service" options={[{ value: 'anthropic', label: 'Claude' }, { value: 'gemini', label: 'Gemini' }, { value: 'openai', label: 'OpenAI' }]} value={which} onChange={(p: Provider) => { setProvider(p); setWhich(p); }} />
      <Service key={which} which={which} onChange={() => refresh((n) => n + 1)} />
      <p className="text-xs text-muted">Keys are stored only on this device and left out of backups. Other apps on this web address could read them, so use a key made just for this, with a low spend limit. Use a personal key, not a work one.</p>
    </Collapsible>
  );
}
