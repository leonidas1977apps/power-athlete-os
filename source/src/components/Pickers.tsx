import { useState } from 'react';
import { ALLERGENS, CUSTOM, allergenLabel } from '../engine/allergens';
import { JOINTS, type Joint } from '../engine/joints';
import { Button, Chip, Field } from './ui';

/** The common allergies and intolerances, plus anything else someone types in. */
export function AllergyPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [text, setText] = useState('');
  const toggle = (key: string) => onChange(value.includes(key) ? value.filter((x) => x !== key) : [...value, key]);
  const custom = value.filter((v) => v.startsWith(CUSTOM));
  const add = () => {
    const word = text.trim().toLowerCase().slice(0, 40);
    setText('');
    if (!word) return;
    const known = ALLERGENS.find(([, label]) => label.toLowerCase() === word)?.[0];
    const key = known ?? CUSTOM + word;
    if (!value.includes(key)) onChange([...value, key]);
  };
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {ALLERGENS.map(([key, label]) => <Chip key={key} on={value.includes(key)} onClick={() => toggle(key)}>{label}</Chip>)}
        {custom.map((key) => <Chip key={key} on onClick={() => toggle(key)}>{allergenLabel(key)} ✕</Chip>)}
      </div>
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <Field label="Something else? Add your own"><input value={text} placeholder="e.g. kiwi" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} /></Field>
        </div>
        <Button onClick={add} disabled={!text.trim()}>Add</Button>
      </div>
    </div>
  );
}

export function JointPicker({ value, onToggle }: { value: Joint[]; onToggle: (j: Joint) => void }) {
  return (
    <div className="mt-4 space-y-4 text-left">
      {(['upper', 'lower'] as const).map((side) => (
        <div key={side}>
          <p className="mb-3 text-xs font-semibold text-muted">{side === 'upper' ? 'Neck, arms and upper back' : 'Lower back and legs'}</p>
          <div className="flex flex-wrap justify-start gap-2">
            {JOINTS.filter((j) => j.side === side).map((j) => <Chip key={j.key} on={value.includes(j.key)} onClick={() => onToggle(j.key)}>{j.label}</Chip>)}
          </div>
        </div>
      ))}
    </div>
  );
}
