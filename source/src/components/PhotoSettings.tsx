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
  const [test, setTest] = useState('');
  const check = async () => {
    setTest('Testing…');
    try {
      const { askAI } = await import('../lib/ai');
      await askAI([{ type: 'text', text: 'Reply with the single word OK.' }], undefined, { quick: true, limitMs: 45_000, onStatus: setTest });
      setTest(`✓ Your key works with ${s.company}.`);
    } catch (e) {
      setTest(`▲ ${(e as Error).message}`);
    }
  };
  return (
    <>
      <p className="text-sm">What you choose to send goes to {s.company} and is charged to your API account.</p>
      {saved ? (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-volt">✓ {s.keyLabel} saved on this device</p>
          {/* Enough to compare with the service's own page, without showing the key. */}
          <p className="text-xs text-muted">Starts {getKey(which).slice(0, 4)}, ends {getKey(which).slice(-4)}, {getKey(which).length} characters.</p>
          {!s.shape.test(getKey(which)) && <p className="text-sm font-semibold text-warn">▲ This does not look like {s.article} {s.name} key, which usually starts {s.starts}. Remove it and copy the key again.</p>}
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" disabled={test === 'Testing…'} onClick={() => void check()}>Test key</Button>
            <Button onClick={() => { store(''); setTest(''); }}>Remove saved key</Button>
          </div>
          {test && <p role="status" className="text-sm font-semibold break-words">{test}</p>}
        </div>
      ) : (
        <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); store(typed.trim()); setTyped(''); }}>
          <Field label={s.keyLabel}><input type="password" autoComplete="new-password" value={typed} onChange={(e) => setTyped(e.target.value)} /></Field>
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
