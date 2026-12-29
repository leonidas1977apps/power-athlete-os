import { useState } from 'react';
import { Button, Collapsible, Field } from './ui';
import { MODELS, getKey, getModel, setKey, setModel } from '../lib/aiSettings';

export default function PhotoSettings() {
  const [saved, setSaved] = useState(() => !!getKey());
  const [typed, setTyped] = useState('');
  const [model, pick] = useState(getModel);
  return (
    <Collapsible info="photoAi" title="Photo estimates" summary={saved ? 'Key saved on this device' : 'Off: no key yet'}>
      <p className="text-sm">A photo you choose is sent to Anthropic, the maker of Claude, and charged to your API account.</p>
      <p className="text-sm text-muted">The key is stored only on this device and left out of backups. Other apps on this web address could read it, so use a key made just for this, with a low spend limit.</p>
      {saved ? (
        <Button onClick={() => { setKey(''); setSaved(false); }}>Remove saved key</Button>
      ) : (
        <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); setKey(typed.trim()); setTyped(''); setSaved(!!getKey()); }}>
          <Field label="Anthropic API key"><input type="password" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} /></Field>
          <Button variant="primary" type="submit" disabled={!typed.trim()}>Save key on this device</Button>
        </form>
      )}
      <Field label="Model">
        <select value={model} onChange={(e) => { setModel(e.target.value); pick(e.target.value); }}>
          {MODELS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
        </select>
      </Field>
    </Collapsible>
  );
}
