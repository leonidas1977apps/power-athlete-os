import { useId, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';

export function Card({ title, right, children, className = '' }: { title?: ReactNode; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-line bg-surface p-4 ${className}`}>
      {(title || right) && (
        <header className="mb-3 flex items-start justify-between gap-3">
          <h2 className="text-sm font-bold tracking-wide uppercase">{title}</h2>
          {right}
        </header>
      )}
      {children}
    </section>
  );
}

const variants = {
  primary: 'bg-volt text-black',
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
            className={`min-h-9 flex-1 rounded-lg px-2 text-sm font-semibold ${on ? 'bg-volt text-black' : 'text-muted'}`}>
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
      className={`min-h-10 rounded-full border px-3 text-sm font-semibold ${on ? 'border-volt bg-volt text-black' : 'border-line bg-raised'}`}>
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
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 sm:items-center">
      <div role="alertdialog" aria-modal="true" aria-label={title} className="w-full max-w-md rounded-2xl border border-line bg-surface p-4">
        <h2 className="mb-2 text-lg font-bold">{title}</h2>
        <div className="mb-4 space-y-2 text-sm">{children}</div>
        <div className="flex justify-end gap-2">{actions}</div>
      </div>
    </div>
  );
}

export function Collapsible({ title, summary, children }: { title: string; summary?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="rounded-2xl border border-line bg-surface">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-14 w-full items-center justify-between gap-3 p-4 text-left">
        <span>
          <span className="block text-sm font-bold tracking-wide uppercase">{title}</span>
          {summary && <span className="block text-xs text-muted">{summary}</span>}
        </span>
        <span aria-hidden className="text-muted">{open ? '▲' : '▼'}</span>
      </button>
      {open && <div className="space-y-3 border-t border-line p-4">{children}</div>}
    </section>
  );
}
