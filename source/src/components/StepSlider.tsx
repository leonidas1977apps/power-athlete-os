import { STEPS } from '../engine/activity';

export default function StepSlider({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div>
      <p><span className="text-4xl font-black tabular-nums">{value.toLocaleString('en-GB')}</span> <span className="text-sm text-muted">steps a day</span></p>
      <input type="range" aria-label="Daily step goal" min={STEPS.min} max={STEPS.max} step={STEPS.every} value={value} onChange={(e) => onChange(Number(e.target.value))} className="step-slider mt-2 h-11 w-full accent-volt" />
      <div aria-hidden className="flex justify-between text-xs text-muted tabular-nums"><span>{STEPS.min.toLocaleString('en-GB')}</span><span>{STEPS.max.toLocaleString('en-GB')}</span></div>
      <p className="mt-2 text-sm text-muted">We suggest at least {STEPS.suggested.toLocaleString('en-GB')}. Health gains are clear by then, and more is fine if it suits you.</p>
    </div>
  );
}
