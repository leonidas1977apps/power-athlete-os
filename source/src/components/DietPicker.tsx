import type { Profile } from '../types';
import { Segmented } from './ui';

export default function DietPicker({ value, onChange }: { value: Profile['diet']; onChange: (diet: Profile['diet']) => void }) {
  return (
    <div>
      <p className="mb-1 text-xs font-semibold text-muted">Do you follow a meat-free diet?</p>
      <Segmented label="Diet" options={[{ value: 'none', label: 'No' }, { value: 'vegetarian', label: 'Vegetarian' }, { value: 'vegan', label: 'Vegan' }]} value={value ?? 'none'} onChange={(v) => onChange(v === 'none' ? undefined : v)} />
    </div>
  );
}
