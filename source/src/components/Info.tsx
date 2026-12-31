import { dnaCutoff } from '../engine/dna';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../data';
import { help, type Help, type HelpKey } from '../help';
import { Button } from './ui';
import { useSheetMotion } from '../lib/sheetMotion';

// Only the topmost sheet answers Escape, since one sheet can open another.
const stack: object[] = [];

/** The one shape every bottom sheet shares: the full width of the screen, docked to the bottom, square where it meets it. */
export const SHEET_PANEL = 'flex w-full flex-col rounded-t-[28px] border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] text-left tracking-normal normal-case';
export const SHEET_OVERLAY = 'fixed inset-0 z-50 flex items-end justify-center bg-black/70';

/** The grip at the top. Dragging it down far enough closes the sheet. */
export function Handle({ onClose }: { onClose?: () => void }) {
  const drag = useRef<{ y: number; panel: HTMLElement } | null>(null);
  const move = (y: number) => Math.max(0, y - drag.current!.y);
  const end = (y: number) => {
    if (!drag.current) return;
    const far = move(y) > 90;
    if (far && onClose) onClose();
    else drag.current.panel.style.transform = '';
    drag.current = null;
  };
  return (
    <div aria-hidden data-handle className="flex h-6 flex-none cursor-grab touch-none items-center justify-center"
      onPointerDown={(e) => { if (!onClose) return; drag.current = { y: e.clientY, panel: e.currentTarget.parentElement! }; e.currentTarget.setPointerCapture?.(e.pointerId); }}
      onPointerMove={(e) => { if (drag.current) drag.current.panel.style.transform = `translateY(${move(e.clientY)}px)`; }}
      onPointerUp={(e) => end(e.clientY)} onPointerCancel={() => end(0)}>
      <span className="h-1.5 w-10 rounded-full bg-muted/50" />
    </div>
  );
}

/**
 * A bottom sheet that closes on its button, its handle, the backdrop or Escape. `tall` takes it up to just under the
 * app's title, for something that is used rather than read; `footer` stays put below the scrolling part.
 */
export function Sheet({ title, heading, children, actions, footer, onClose, tall }: { title: string; heading?: ReactNode; children: ReactNode; actions?: ReactNode; footer?: ReactNode; onClose: () => void; tall?: boolean }) {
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
    <div ref={motion} className={SHEET_OVERLAY} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={`${SHEET_PANEL} ${tall ? 'h-[calc(100dvh-var(--header-h)-0.25rem)]' : 'max-h-[88dvh]'}`}>
        <Handle onClose={onClose} />
        <div className="mx-auto flex w-full max-w-xl flex-none items-start justify-between gap-3 px-4 pb-2">
          {heading ?? <h2 className="text-lg font-bold">{title}</h2>}
          <button ref={close} type="button" aria-label="Close" onClick={onClose} className="-mt-2 -mr-2 h-11 w-11 flex-none rounded-full text-xl text-muted">✕</button>
        </div>
        <div data-sheet-body className={`mx-auto w-full max-w-xl space-y-3 overflow-x-hidden overflow-y-auto overscroll-contain px-4 pb-4 text-sm font-normal ${tall ? 'min-h-0 flex-1' : ''}`}>{children}</div>
        {footer && <div className="flex-none border-t border-line p-3"><div className="mx-auto max-w-xl">{footer}</div></div>}
        {actions && <div className="flex flex-none justify-end gap-2 border-t border-line p-3">{actions}</div>}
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
      <button type="button" aria-haspopup="dialog" aria-label={`What is ${help(topic, { protocol, athlete }).title}?`} onClick={() => setOpen(true)} className="-m-3.5 flex h-11 w-11 flex-none items-center justify-center text-muted/70 hover:text-ink">
        <svg aria-hidden viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
          <circle cx="8" cy="8" r="6.5" />
          <path d="M8 7.4v3.4M8 5.1v.1" />
        </svg>
      </button>
      {open && <HelpSheet topic={topic} onClose={() => setOpen(false)} />}
    </>
  );
}
