import { useId, useState } from 'react';
import Icon from './Icons';
import { RULES } from '../engine/password';

/** Masked until the eye is tapped; the cross hides it again. */
export function PasswordInput({ label, value, onChange, autoComplete, describedBy }: { label: string; value: string; onChange: (v: string) => void; autoComplete: string; describedBy?: string }) {
  const [shown, setShown] = useState(false);
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-semibold text-muted">{label}</label>
      <div className="relative">
        <input id={id} type={shown ? 'text' : 'password'} autoComplete={autoComplete} autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-describedby={describedBy} value={value} onChange={(e) => onChange(e.target.value)} className="!pr-12" />
        <button type="button" aria-label={shown ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`} aria-controls={id} onClick={() => setShown(!shown)} className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-muted">
          <Icon name={shown ? 'cross' : 'eye'} className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}

const Rule = ({ met, children }: { met: boolean; children: string }) => (
  <li className={`flex items-center gap-2 ${met ? 'text-good' : 'text-muted'}`}>
    <span aria-hidden className={`flex h-4 w-4 flex-none items-center justify-center rounded-full border text-[0.625rem] font-black ${met ? 'border-good' : 'border-line'}`}>{met ? '✓' : ''}</span>
    {children}
    <span className="sr-only">{met ? ', met' : ', not yet met'}</span>
  </li>
);

/** A new password typed twice, with each rule ticking off as it is met. */
export function NewPassword({ password, again, onPassword, onAgain, label = 'Password' }: { password: string; again: string; onPassword: (v: string) => void; onAgain: (v: string) => void; label?: string }) {
  const id = useId();
  return (
    <>
      <PasswordInput label={label} value={password} onChange={onPassword} autoComplete="new-password" describedBy={id} />
      <ul id={id} aria-live="polite" className="space-y-1 text-xs font-semibold">
        {RULES.map(([rule, met]) => <Rule key={rule} met={met(password)}>{rule}</Rule>)}
      </ul>
      <PasswordInput label={`${label} again`} value={again} onChange={onAgain} autoComplete="new-password" />
      {again && <ul aria-live="polite" className="text-xs font-semibold"><Rule met={again === password}>{again === password ? 'Passwords match' : 'Passwords do not match yet'}</Rule></ul>}
    </>
  );
}
