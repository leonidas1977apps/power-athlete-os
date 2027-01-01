import { createPortal } from 'react-dom';
import { useId, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import InfoButton, { Handle, SHEET_OVERLAY, SHEET_PANEL } from './Info';
import Icon, { type IconName } from './Icons';
import { useSheetMotion } from '../lib/sheetMotion';
import type { HelpKey } from '../help';

/** Keeps the icon on the same line as the last word, so it never wraps on its own. */
function WithInfo({ title, info }: { title: ReactNode; info: HelpKey }) {
  const words = typeof title === 'string' ? title.split(' ') : null;
  const last = words ? words.pop() : title;
  return (
    <>
      {words && words.length > 0 && `${words.join(' ')} `}
      <span className="whitespace-nowrap">{last}<span className="relative ml-1.5 inline-flex align-middle"><InfoButton topic={info} /></span></span>
    </>
  );
}

/** Which kind of record a card is about, told by its help topic. */
const KIND: Partial<Record<HelpKey, [IconName, string]>> = {
  water: ['water', 'text-water'],
  foodDiary: ['food', 'text-food'], dailyGoal: ['food', 'text-food'], week: ['food', 'text-food'], mealSequence: ['food', 'text-food'],
  training: ['training', 'text-train'], workout: ['training', 'text-train'],
  readiness: ['weight', 'text-body'],
  steps: ['steps', 'text-accent2'], energyBurned: ['burn', 'text-train'], sleepStages: ['sleep', 'text-body'],
};

export function Card({ title, right, info, children, className = '' }: { title?: ReactNode; right?: ReactNode; info?: HelpKey; children: ReactNode; className?: string }) {
  const kind = info && KIND[info];
  return (
    <section className={`card rounded-3xl border border-line bg-surface p-5 ${className}`}>
      {(title || right || info) && (
        <header className="mb-3 flex items-start justify-between gap-3">
          <div className={`flex min-w-0 items-center gap-2 ${kind ? kind[1] : ''}`}>
            {kind && <Icon name={kind[0]} className="h-4 w-4" />}
            <h2 className="min-w-0 text-sm font-bold">{info ? <WithInfo title={title} info={info} /> : title}</h2>
          </div>
          {right && <span className="flex-none">{right}</span>}
        </header>
      )}
      {children}
    </section>
  );
}

const variants = {
  primary: 'bg-volt text-on-volt',
  ghost: 'bg-raised text-ink border border-line',
  danger: 'bg-critical text-white',
};
export function Button({ variant = 'ghost', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof variants }) {
  return <button type="button" {...props} className={`min-h-11 rounded-xl px-4 py-2 text-sm font-bold disabled:opacity-40 ${variants[variant]} ${className}`} />;
}

const tones = { info: 'border-s1 bg-s1/10', warn: 'border-warn bg-warn/10', critical: 'border-critical bg-critical/10', good: 'border-good bg-good/10' };
const icons = { info: 'ⓘ', warn: '▲', critical: '■', good: '✓' };
export function Banner({ tone, title, children }: { tone: keyof typeof tones; title: string; children?: ReactNode }) {
  return (
    <div role="status" className={`rounded-2xl border-l-4 p-3 ${tones[tone]}`}>
      <p className="text-sm font-bold"><span aria-hidden className="mr-2">{icons[tone]}</span>{title}</p>
      {children && <div className="mt-1 space-y-2 text-sm text-ink/90">{children}</div>}
    </div>
  );
}

const badges = { good: 'border-good', warn: 'border-warn', critical: 'border-critical', plain: 'border-line', volt: 'border-volt' };
export function Badge({ tone = 'plain', children }: { tone?: keyof typeof badges; children: ReactNode }) {
  return <span className={`inline-block rounded-full border px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${badges[tone]}`}>{children}</span>;
}

export function Segmented<T extends string | number>({ label, options, value, onChange }: { label?: string; options: readonly (T | { value: T; label: string })[]; value: T | undefined; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-1 rounded-xl border border-line bg-bg p-1">
      {options.map((o) => {
        const opt = typeof o === 'object' ? o : { value: o, label: String(o) };
        const on = opt.value === value;
        return (
          <button key={String(opt.value)} type="button" role="radio" aria-checked={on} onClick={() => onChange(opt.value)}
            className={`min-h-11 flex-1 rounded-lg px-2 text-sm font-semibold ${on ? 'bg-volt text-on-volt' : 'text-muted'}`}>
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={`min-h-11 rounded-full border px-3 text-sm font-semibold ${on ? 'border-volt bg-volt text-on-volt' : 'border-line bg-raised'}`}>
      {children}
    </button>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-xs font-semibold text-muted">{label}</span>
      {children}
    </label>
  );
}

export function NumberInput({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <Field label={label}>
      <input inputMode="decimal" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value.replace(',', '.').replace(/[^0-9.]/g, ''))} />
    </Field>
  );
}

export const num = (s: string) => (s.trim() === '' || Number.isNaN(Number(s)) ? undefined : Number(s));
export const str = (n: number | undefined | null) => (n == null ? '' : String(n));

/** A numeric setting that commits on blur, so half-typed values never reach the engine. */
export function SettingNumber({ label, value, onCommit }: { label: string; value: number; onCommit: (n: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <Field label={label}>
      <input inputMode="decimal" value={draft ?? String(value)} onChange={(e) => setDraft(e.target.value.replace(',', '.'))}
        onBlur={() => {
          const n = draft == null ? undefined : num(draft);
          if (n != null) onCommit(n);
          setDraft(null);
        }} />
    </Field>
  );
}

export function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  const id = useId();
  return (
    <div className="flex items-start gap-3 py-1">
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <label htmlFor={id} className="text-sm">
        <span className="font-semibold">{label}</span>
        {hint && <span className="block text-muted">{hint}</span>}
      </label>
    </div>
  );
}

export function Modal({ title, children, actions }: { title: string; children: ReactNode; actions: ReactNode }) {
  const motion = useSheetMotion();
  return createPortal(
    <div ref={motion} className={SHEET_OVERLAY}>
      {/* A question that must be answered, so the handle is only there to show what this is. */}
      <div role="alertdialog" aria-modal="true" aria-label={title} className={`${SHEET_PANEL} max-h-[88dvh]`}>
        <Handle />
        <div className="overflow-y-auto px-4 pb-4">
          <h2 className="mb-2 text-lg font-bold">{title}</h2>
          <div className="mb-4 space-y-2 text-sm">{children}</div>
          <div className="flex justify-end gap-2">{actions}</div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** The one way an expandable card opens and closes: a chevron centred at its foot. */
export function Expander({ open, onToggle, controls, label }: { open: boolean; onToggle: () => void; controls: string; label: string }) {
  return (
    <button type="button" aria-expanded={open} aria-controls={controls} aria-label={`${open ? 'Hide' : 'Show'} ${label}`} onClick={onToggle} className={`flex min-h-11 w-full items-center justify-center text-muted ${open ? 'border-t border-line' : ''}`}>
      <svg aria-hidden viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={open ? 'rotate-180' : ''}>
        <path d="m6 9 6 6 6-6" />
      </svg>
    </button>
  );
}

export function Collapsible({ title, summary, info, children }: { title: string; summary?: string; info: HelpKey; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="card rounded-3xl border border-line bg-surface">
      <div className="relative min-h-14 p-4">
        <button type="button" aria-label={title} aria-expanded={open} onClick={() => setOpen(!open)} className="absolute inset-0 rounded-2xl" />
        <div className="min-w-0">
          <div>
            <span className="text-sm font-bold"><WithInfo title={title} info={info} /></span>
          </div>
          {summary && <span className="block text-xs text-muted">{summary}</span>}
        </div>
      </div>
      {open && <div id={`more-${info}`} className="space-y-3 border-t border-line p-4">{children}</div>}
      <div className="-mt-3"><Expander open={open} onToggle={() => setOpen(!open)} controls={`more-${info}`} label={title} /></div>
    </section>
  );
}
