import { useState, type ReactNode } from 'react';
import { useApp } from '../data';
import { HelpBody } from './Info';
import type { DayPlan } from '../engine/plan';
import { help, type HelpKey } from '../help';
import { fmtDate } from '../engine/dates';

interface Step { label: string; current: boolean; done: boolean }
type Section = 'block' | 'fortnight' | 'food';

const notch = '10px';
const shape = (first: boolean, last: boolean) =>
  `polygon(0 0, ${last ? '100% 0, 100% 100%' : `calc(100% - ${notch}) 0, 100% 50%, calc(100% - ${notch}) 100%`}, 0 100%${first ? '' : `, ${notch} 50%`})`;

/** A row of chevrons. Tappable only when given somewhere to go. */
function Chevrons({ steps, onSelect }: { steps: Step[]; onSelect?: () => void }) {
  return (
    <ol className="flex">
      {steps.map((s, i) => {
        const props = {
          style: { clipPath: shape(i === 0, i === steps.length - 1) },
          className: `flex h-10 w-full items-center justify-center px-3 text-xs font-bold whitespace-nowrap focus-visible:underline ${s.current ? 'bg-volt text-on-volt' : s.done ? 'bg-volt/30 text-ink' : 'bg-raised text-muted'}`,
        };
        const label = <>{s.done && <span aria-label="done">✓ </span>}{s.label}</>;
        return (
          <li key={`${s.label}-${i}`} aria-current={s.current ? 'step' : undefined} className={`min-w-0 flex-1 ${i ? '-ml-1' : ''}`}>
            {onSelect ? <button type="button" onClick={onSelect} {...props}>{label}</button> : <span {...props}>{label}</span>}
          </li>
        );
      })}
    </ol>
  );
}

function Item({ name, status, open, onToggle, children }: { name: string; status: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <div className="border-t border-line">
      <h3>
        <button type="button" aria-expanded={open} onClick={onToggle} className="flex min-h-12 w-full items-center justify-between gap-3 py-2 text-left">
          <span>
            <span className="block text-sm font-bold">{name}</span>
            <span className="block text-xs text-muted">{status}</span>
          </span>
          <span aria-hidden className="text-muted">{open ? '−' : '+'}</span>
        </button>
      </h3>
      {open && <div className="space-y-3 pb-3 text-sm">{children}</div>}
    </div>
  );
}

/** Where you are in the three cycles that run side by side. Folded to the training block until asked. */
export default function PhaseTracks({ plan }: { plan: DayPlan }) {
  const { protocol, athlete } = useApp();
  const [open, setOpen] = useState(false);
  const [section, setSection] = useState<Section | null>(null);
  const { weeks, deloadWeek } = protocol.mesocycle;
  const { meso, diet } = plan;

  const block: Step[] = Array.from({ length: weeks }, (_, i) => {
    const week = i + 1;
    const deload = week === deloadWeek || (week === meso.week && meso.manual);
    return { label: deload ? 'Easy' : `Week ${week}`, current: week === meso.week, done: week < meso.week };
  });
  const untilDeload = (deloadWeek - meso.week + weeks) % weeks;
  const blockStatus = meso.isDeload ? `Week ${meso.week} of ${weeks}: easy week now.` : `Week ${meso.week} of ${weeks}. ${untilDeload === 1 ? 'Easy week next.' : `Easy week in ${untilDeload} weeks.`}`;
  const foodStatus = diet.inBreak ? `Diet break: day ${diet.day} of ${diet.length}.` : `Fat loss. Diet break in ${diet.daysUntilBreak} days, from ${fmtDate(diet.nextStart, { day: 'numeric', month: 'short' })}.`;
  const soon = diet.inBreak || diet.daysUntilBreak <= 14;

  const body = (key: HelpKey) => <HelpBody help={help(key, { protocol, athlete })} />;
  const step = (key: HelpKey) => (
    <div className="space-y-2 rounded-xl bg-raised p-3">
      <h4 className="font-bold">{help(key, { protocol, athlete }).title}</h4>
      {body(key)}
    </div>
  );
  const item = (key: Section) => ({ open: section === key, onToggle: () => setSection(section === key ? null : key) });

  return (
    <section aria-label="Where you are" className="card rounded-3xl border border-line bg-surface px-4 pt-4">
      <p className="mb-2 text-xs font-semibold text-muted">{weeks}-week training block · {blockStatus}</p>
      <Chevrons steps={block} onSelect={() => { setOpen(true); setSection('block'); }} />
      {soon && <p className="mt-2 text-xs text-muted">{foodStatus} {diet.reason}.</p>}
      {open && (
        <div id="journey" className="mt-3">
          <Item name="Training block" status={blockStatus} {...item('block')}>
            {body('trainingBlock')}
            {step('buildWeek')}
            {step('deloadWeek')}
          </Item>
          <Item name="Fortnight" status={`Week ${meso.abWeek}, day ${meso.fortnightDay} of 14.`} {...item('fortnight')}>
            <Chevrons steps={[
              { label: 'Week A', current: meso.abWeek === 'A', done: meso.abWeek === 'B' },
              { label: 'Week B', current: meso.abWeek === 'B', done: false },
            ]} />
            {body('fortnight')}
            {step('weekA')}
            {step('weekB')}
          </Item>
          <Item name="Food phase" status={foodStatus} {...item('food')}>
            <Chevrons steps={[
              { label: 'Fat loss', current: !diet.inBreak, done: diet.inBreak },
              { label: 'Diet break', current: diet.inBreak, done: false },
            ]} />
            {body('foodPhase')}
            {step('fatLoss')}
            {step('dietBreak')}
          </Item>
        </div>
      )}
      <button type="button" aria-expanded={open} aria-controls="journey" aria-label={open ? 'Hide journey details' : 'Show journey details'} onClick={() => setOpen(!open)} className={`flex min-h-11 w-full items-center justify-center text-muted ${open ? 'border-t border-line' : ''}`}>
        <svg aria-hidden viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={open ? 'rotate-180' : ''}>
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
    </section>
  );
}
