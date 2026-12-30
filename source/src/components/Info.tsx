import { dnaCutoff } from '../engine/dna';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../data';
import { help, type Help, type HelpKey } from '../help';
import { Button } from './ui';
import { useSheetMotion } from '../lib/sheetMotion';

// Only the topmost sheet answers Escape, since one sheet can open another.
const stack: object[] = [];

/** A bottom sheet that closes on its button, the backdrop or Escape. */
export function Sheet({ title, children, actions, onClose }: { title: string; children: ReactNode; actions?: ReactNode; onClose: () => void }) {
  const close = useRef<HTMLButtonElement>(null);
  const motion = useSheetMotion();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    close.current?.focus();
    const me = {};
    stack.push(me);
    const key = (e: KeyboardEvent) => e.key === 'Escape' && stack.at(-1) === me && onCloseRef.current();
    addEventListener('keydown', key);
    return () => {
      stack.splice(stack.indexOf(me), 1);
      removeEventListener('keydown', key);
      opener?.focus();
    };
  }, []);
  // Rendered on the body, so a sheet opened from the header still sits above the bottom bar.
  return createPortal(
    <div ref={motion} className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] sm:items-center" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className="flex max-h-[80dvh] w-full max-w-md flex-col rounded-2xl border border-line bg-surface text-left tracking-normal normal-case">
        <div className="flex items-start justify-between gap-3 p-4 pb-2">
          <h2 className="text-lg font-bold">{title}</h2>
          <button ref={close} type="button" aria-label="Close" onClick={onClose} className="-mt-2 -mr-2 h-11 w-11 flex-none rounded-full text-xl text-muted">✕</button>
        </div>
        <div className="space-y-3 overflow-x-hidden overflow-y-auto px-4 pb-4 text-sm font-normal">{children}</div>
        {actions && <div className="flex justify-end gap-2 border-t border-line p-3">{actions}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function HelpBody({ help: h }: { help: Help }) {
  return (
    <>
      <p>{h.what}</p>
      {h.why && <p><strong className="block text-volt">Why it matters</strong>{h.why}</p>}
      {h.how && (
        <div>
          <strong className="block text-volt">Good to know</strong>
          <ul className="list-disc space-y-1 pl-5">{h.how.map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
      )}
    </>
  );
}

export function HelpSheet({ topic, onClose }: { topic: HelpKey; onClose: () => void }) {
  const { protocol, athlete, genetics } = useApp();
  const ctx = { athlete, protocol: { ...protocol, caffeineCutoff: dnaCutoff(protocol.caffeineCutoff, genetics).time } };
  const h = help(topic, ctx);
  return (
    <Sheet title={h.title} onClose={onClose} actions={<Button variant="primary" onClick={onClose}>Got it</Button>}>
      <HelpBody help={h} />
    </Sheet>
  );
}

/** A quiet ⓘ that sits right after a title. The tap area is much larger than the mark. */
export default function InfoButton({ topic }: { topic: HelpKey }) {
  const [open, setOpen] = useState(false);
  const { protocol, athlete } = useApp();
  return (
    <>
      <button type="button" aria-haspopup="dialog" aria-label={`What is ${help(topic, { protocol, athlete }).title}?`} onClick={() => setOpen(true)} className="-m-2 flex h-8 w-8 flex-none items-center justify-center text-muted/70 hover:text-ink">
        <svg aria-hidden viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
          <circle cx="8" cy="8" r="6.5" />
          <path d="M8 7.4v3.4M8 5.1v.1" />
        </svg>
      </button>
      {open && <HelpSheet topic={topic} onClose={() => setOpen(false)} />}
    </>
  );
}
