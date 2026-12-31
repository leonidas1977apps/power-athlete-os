import { SLEEP_CHOICES, sleepFloor } from '../lib/sleepGoal';
import { Field } from './ui';

export default function SleepTarget({ value, age, onChange }: { value: number; age?: number; onChange: (min: number) => void }) {
  return (
    <Field label="Sleep target each night">
      <select value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {SLEEP_CHOICES.filter((m) => m >= sleepFloor(age)).map((m) => <option key={m} value={m}>{m / 60} hours</option>)}
      </select>
    </Field>
  );
}
