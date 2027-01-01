import { useApp, useNow } from '../data';
import { saveDaily } from '../db';
import { dnaCutoff } from '../engine/dna';
import { dayPlan } from '../engine/plan';
import { readiness } from '../engine/readiness';
import { supplementCards } from '../engine/supplements';
import { caffeineLeft, guard } from '../engine/targets';
import { Badge, Card, Toggle } from './ui';

export default function Supplements({ date }: { date: string }) {
  const { supplements, daily, today, protocol, state, genetics } = useApp();
  const plan = dayPlan(date, { state, protocol, today, level: readiness(daily, date, protocol).level });
  const now = useNow(60_000);
  const log = daily.find((d) => d.date === date);
  const taken = new Set(log?.taken ?? []);
  const cards = supplementCards(supplements, plan.mode, plan.trainingDay, !!log?.highSweat);
  const until = dnaCutoff(protocol.caffeineCutoff, genetics).time;
  const cutOff = date === today && caffeineLeft(now, until, state.profile?.bedtime) <= 0;
  const toggle = (id: string) => {
    const next = new Set(taken);
    if (!next.delete(id)) next.add(id);
    void saveDaily(date, { taken: [...next] });
  };
  if (state.extras === false) return null;
  if (state.profile && guard(state.profile).reasons.length > 0) return <Card title="Supplements" info="supplements"><p className="text-sm">Because of your health answers, no supplement list is suggested. Ask a pharmacist or your doctor what is right for you.</p></Card>;
  if (!supplements.blocks.some((b) => b.items.length)) return <Card title="Supplements" info="supplements"><p className="text-sm">Nothing listed yet. Add what you take, and when, in <a className="link" href="#account">your account</a> under Supplement matrix.</p></Card>;
  return (
    <Card title="Supplements and hydration" info="supplements" right={<Badge>{{ fed: 'Fed', omad: 'OMAD', fast: 'Fasting Shield', refeed: 'Re-Feed', deload: 'Deload' }[plan.mode]}</Badge>}>
      <Toggle label={date === today ? 'High-sweat session today' : 'High-sweat session'} hint="Turns on the electrolyte bolus." checked={!!log?.highSweat} onChange={(v) => saveDaily(date, { highSweat: v })} />
      {cards.map((block) => (
        <fieldset key={block.id} className="mt-3 border-t border-line pt-3">
          <legend className="float-left w-full text-sm font-bold"><span className="text-volt">{block.time}</span> {block.title}</legend>
          {block.note && <p className="clear-both text-xs text-muted">{block.note}</p>}
          <div className="clear-both">
            {block.items.map((item) => (
              <label key={item.id} className="flex min-h-11 items-center gap-3 text-sm">
                <input type="checkbox" checked={taken.has(item.id)} disabled={item.caffeine && cutOff && !taken.has(item.id)} onChange={() => toggle(item.id)} />
                <span className={taken.has(item.id) ? 'text-muted line-through' : ''}>
                  {item.name} <span className="text-muted">· {item.dose}</span>
                  {item.caffeine && cutOff && <span className="block text-xs text-critical">Past the {until} cut-off.</span>}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </Card>
  );
}
