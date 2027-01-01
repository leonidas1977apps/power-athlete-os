import { allergenLabel, resolveKey } from '../engine/allergens';
import { dnaCautions, dnaCutoff } from '../engine/dna';
import { dnaEffects, unusedNotes } from '../engine/dnaPlan';
import { AREAS, areaOf, isCut, type Area } from '../engine/docImport';
import { Fragment, useState } from 'react';
import { useApp } from '../data';
import { db, saveConfig } from '../db';
import { Badge, Button, Card, Chip, Field, Modal, NumberInput, Segmented, num } from '../components/ui';
import InfoButton, { Sheet } from '../components/Info';
import { explain } from '../content/genes';
import { prefs } from '../lib/prefs';
import DocImport from '../components/DocImport';
import { fmtDate } from '../engine/dates';
import type { Food, LabMarker, LabPanel, Trait } from '../types';

export default function Biology() {
  const [view, setView] = useState<'dna' | 'food' | 'labs'>('food');
  const hasNotes = useApp().genetics.traits.length > 0;
  return (
    <>
      <header>
        <h1 className="text-2xl font-black">Biology</h1>
        <p className="text-sm text-muted">Food lookup, blood work and your reference notes.</p>
      </header>
      <DocImport />
      <Segmented label="Biology section" options={[{ value: 'food' as const, label: 'Foods' }, ...(hasNotes ? [{ value: 'dna' as const, label: 'DNA' }] : []), { value: 'labs' as const, label: 'Labs' }]} value={view} onChange={setView} />
      {view === 'dna' ? <Dna /> : view === 'food' ? <Foods /> : <Labs />}
    </>
  );
}

function Dna() {
  const { genetics } = useApp();
  const [q, setQ] = useState('');
  const [area, setArea] = useState<Area | null>(null);
  const [clear, setClear] = useState<Area | null>(null);
  const [about, setAbout] = useState<Trait | null>(null);
  const [seen, setSeen] = useState(prefs.cutSeen);
  const cut = genetics.traits.filter(isCut).length;
  const areas = AREAS.filter((a) => genetics.traits.some((t) => areaOf(t) === a));
  const needle = q.trim().toLowerCase();
  const found = genetics.traits.filter((t) => (!area || areaOf(t) === area) && (!needle || [t.title, t.result, t.rule, t.category, areaOf(t), ...t.genes].join(' ').toLowerCase().includes(needle)));
  return (
    <>
      <div className="flex items-center gap-1.5">
        <p className="text-xs text-muted">{genetics.source} sample {genetics.sample}</p>
        <InfoButton topic="notes" />
      </div>
      {cut > seen && (
        <Card title="Some notes were cut short">
          <p className="text-sm">A fault in APEX, now fixed, kept only the first part of long notes when your document was read. The app does not keep your file, so choose it again under "Add from a document" above and the whole notes will replace these.</p>
          <p className="mt-2 text-xs text-muted">Cut notes are marked below. Until they are replaced, reports do not quote them.</p>
          <Button className="mt-2 w-full" onClick={() => { prefs.setCutSeen(cut); setSeen(cut); }}>Got it, hide this</Button>
        </Card>
      )}
      <Effects />
      <input type="search" aria-label="Search genes and rules" placeholder="Search gene, genotype or rule (e.g. salt)" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="flex flex-wrap gap-2">{areas.map((a) => <Chip key={a} on={area === a} onClick={() => setArea(area === a ? null : a)}>{a} {genetics.traits.filter((t) => areaOf(t) === a).length}</Chip>)}</div>
      {areas.map((a) => {
        const notes = found.filter((t) => areaOf(t) === a);
        if (!notes.length) return null;
        return (
          <Fragment key={a}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-black">{a}</h2>
              <button type="button" aria-label={`Delete ${a} notes`} className="min-h-11 text-xs link" onClick={() => setClear(a)}>Delete</button>
            </div>
            {notes.map((t) => (
              <Card key={genetics.traits.indexOf(t)} title={t.title} right={<button type="button" aria-label={`More about ${t.title}`} onClick={() => setAbout(t)} className="-my-3 -mr-3 flex h-11 w-11 items-center justify-center"><span aria-hidden className="flex h-5 w-5 items-center justify-center rounded-full border border-volt text-xs font-bold text-volt italic">i</span></button>}>
                <p className="mb-1 font-bold text-volt">{t.result}</p>
                <p className="text-sm">{t.rule}</p>
                {isCut(t) && <p className="mt-1 text-xs font-semibold text-warn">▲ Cut short when it was read. Add the document again.</p>}
                {t.genes.length > 0 && <div className="mt-2 flex flex-wrap gap-1">{t.genes.map((g, i) => <Badge key={i}>{g}</Badge>)}</div>}
              </Card>
            ))}
          </Fragment>
        );
      })}
      {!found.length && <p className="text-sm text-muted">No genotype or rule matches “{q}”.</p>}
      {about && <About trait={about} onClose={() => setAbout(null)} />}
      {clear && (
        <Modal title={`Delete ${clear} notes?`} actions={<><Button onClick={() => setClear(null)}>Keep</Button><Button variant="danger" onClick={() => { void saveConfig('genetics', { ...genetics, traits: genetics.traits.filter((t) => areaOf(t) !== clear) }); setClear(null); setArea(null); }}>Delete</Button></>}>
          <p>{genetics.traits.filter((t) => areaOf(t) === clear).length} notes under this heading will be removed from this device. You can add the report again to bring them back.</p>
        </Modal>
      )}
    </>
  );
}

/** The fuller story of one result: what the gene does, and what the report said about it. */
function About({ trait: t, onClose }: { trait: Trait; onClose: () => void }) {
  const known = explain(t.genes);
  return (
    <Sheet title={t.title} onClose={onClose} actions={<Button variant="primary" onClick={onClose}>Got it</Button>}>
      <p className="font-bold text-volt">{t.result}</p>
      {known.map((g) => <p key={g.gene}><strong className="block">What {g.gene} does</strong>{g.text}</p>)}
      {t.about && <p className="whitespace-pre-line"><strong className="block">What your report says</strong>{t.about}</p>}
      {t.rule && <p><strong className="block">Its advice</strong>{t.rule}</p>}
      {!t.about && <p className="text-muted">For your report’s own explanation, choose the document again under “Add from a document”.</p>}
      <p className="text-xs text-muted">General descriptions of genes are not a reading of your result, and one gene rarely decides anything on its own. Not medical advice.</p>
    </Sheet>
  );
}

/** What the report actually changes, and what is only there to read. */
function Effects() {
  const { genetics, state, protocol } = useApp();
  const declared = (state.profile?.allergens ?? []).map(resolveKey);
  const { training, food } = dnaEffects(genetics, state.profile);
  const cut = dnaCutoff(protocol.caffeineCutoff, genetics);
  const eating = [
    ...food,
    ...(cut.from ? [{ text: `Caffeine cut-off is brought forward to ${cut.time}.`, from: cut.from }] : []),
    ...dnaCautions(genetics, declared).map((c) => ({ text: `Foods mentioning ${allergenLabel(c.key).toLowerCase()} are flagged.`, from: c.from })),
  ];
  const unused = unusedNotes(genetics, [...training, ...eating].map((e) => e.from));
  return (
    <Card title="How your DNA report shapes your plan">
      {([['Training', training], ['Food and drink', eating]] as const).map(([title, list]) => (
        <section key={title} className="mb-3">
          <h3 className="text-xs font-bold text-volt">{title}</h3>
          {list.length ? (
            <ul className="mt-1 space-y-2 text-sm">{list.map((e) => <li key={e.text}>{e.text}<span className="block text-xs text-muted">{e.from}</span></li>)}</ul>
          ) : <p className="mt-1 text-sm text-muted">Nothing in your notes changes this.</p>}
        </section>
      ))}
      {unused.length > 0 && (
        <details>
          <summary className="min-h-11 content-center text-sm font-semibold">{unused.length} {unused.length === 1 ? 'note is' : 'notes are'} for reading only</summary>
          <p className="text-sm text-muted">{unused.join(', ')}. These do not change your plan. Reports may quote their advice. Supplement doses are never turned into targets.</p>
        </details>
      )}
      <p className="mt-2 text-xs text-muted">The report only ever adds caution, and anything you have declared yourself stays. Blood results are charted under Labs and do not change the plan.</p>
    </Card>
  );
}

const TIERS = [
  { key: 'red', label: 'Red: exclude', tone: 'critical' },
  { key: 'amber', label: 'Amber: limit / rotate', tone: 'warn' },
  { key: 'watch', label: 'Watchlist: monitor', tone: 'volt' },
  { key: 'low', label: 'Low (below watchlist)', tone: 'plain' },
  { key: 'green', label: 'Green: preferred core', tone: 'good' },
] as const;

// The same colours as the figures in the lists below, so the pills work as their key.
const PILL = { red: 'border-critical bg-critical/20', amber: 'border-warn bg-warn/20', watch: 'border-volt bg-volt/20', low: 'border-line', green: 'border-good bg-good/20' } as const;

function Foods() {
  const { foods } = useApp();
  const [q, setQ] = useState('');
  const [tier, setTier] = useState<string | null>(null);
  const { redMin, amberMin, watchMin } = foods.tiers;
  const tierOf = (f: Food) => (f.uml >= redMin ? 'red' : f.uml >= amberMin ? 'amber' : f.uml >= watchMin ? 'watch' : f.uml > 0 ? 'low' : 'green');
  const needle = q.trim().toLowerCase();
  const match = foods.foods.filter((f) => !needle || [f.name, f.group, ...(f.aliases ?? [])].join(' ').toLowerCase().includes(needle));
  const firstTier = TIERS.find((t) => (!tier || t.key === tier) && match.some((f) => tierOf(f) === t.key))?.key;
  return (
    <>
      {foods.date && <p className="text-xs text-muted">{foods.test}, {fmtDate(foods.date)}, ref {foods.ref}. {foods.disclaimer}</p>}
      {!foods.foods.length && <Card title="Food guide" info="foods"><p className="text-sm">Optional. If you have a food sensitivity report, add its foods in <a className="link" href="#account">your account</a> and your diary will flag them.</p></Card>}
      <input type="search" aria-label="Search foods" placeholder="Search a food (e.g. egg, whey, oats)" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="flex gap-1.5">
        {TIERS.filter((t) => t.key !== 'low').map((t) => (
          <button key={t.key} type="button" aria-pressed={tier === t.key} onClick={() => setTier(tier === t.key ? null : t.key)}
            className={`min-h-11 flex-auto rounded-full border-2 px-2 text-sm font-semibold ${PILL[t.key]} ${tier === t.key ? 'ring-2 ring-ink' : ''}`}>
            {t.label.split(':')[0]}
          </button>
        ))}
      </div>
      {TIERS.filter((t) => !tier || t.key === tier).map((t) => {
        const items = match.filter((f) => tierOf(f) === t.key).sort((a, b) => b.uml - a.uml || a.name.localeCompare(b.name));
        if (!items.length) return null;
        return (
          <Card key={t.key} title={t.label} info={t.key === firstTier ? 'foods' : undefined}>
            <ul className="divide-y divide-line">
              {items.map((f) => (
                <li key={foods.foods.indexOf(f)} className="flex items-start justify-between gap-3 py-2 text-sm">
                  <span><span className="font-semibold">{f.name}</span> <span className="text-xs text-muted">{f.group}</span>{f.note && <span className="block text-xs text-muted">{f.note}</span>}</span>
                  <Badge tone={t.tone}>{f.uml}{foods.date ? ' U/ml' : ''}</Badge>
                </li>
              ))}
            </ul>
          </Card>
        );
      })}
      {!match.length && foods.foods.length > 0 && <p className="text-sm text-muted">“{q}” is not in your tested panel. Do not assume it is safe.</p>}
    </>
  );
}

const statusOf = (m: LabMarker) => m.status || (m.min != null && m.value < m.min ? 'Low' : m.max != null && m.value > m.max ? 'High' : m.min != null || m.max != null ? 'Within range' : 'No range');
const toneOf = (s: string) => (/^(normal|optimal|within)/i.test(s) ? 'good' : /sub/i.test(s) ? 'warn' : /low|high/i.test(s) ? 'critical' : 'plain');

/** A bar scaled to this marker's own lab range only; never shared across labs. */
function RangeBar({ m }: { m: LabMarker }) {
  const stops = m.manualMarkers ?? [m.min, m.max].filter((x): x is number => x != null);
  if (stops.length < 2) return null;
  const span = stops[stops.length - 1] - stops[0];
  const lo = Math.min(m.value, stops[0] - span * 0.3);
  const hi = Math.max(m.value, stops[stops.length - 1] + span * 0.3);
  const pct = (x: number) => `${((x - lo) / (hi - lo)) * 100}%`;
  return (
    <div aria-hidden className="relative mt-2 h-2 rounded-full bg-raised">
      {!m.manualMarkers && <div className="absolute h-2 bg-good/40" style={{ left: pct(stops[0]), width: `calc(${pct(stops[1])} - ${pct(stops[0])})` }} />}
      {m.manualMarkers?.map((x) => <div key={x} className="absolute -top-1 h-4 w-0.5 bg-muted" style={{ left: pct(x) }} />)}
      <div className="absolute -top-1 h-4 w-4 -translate-x-1/2 rounded-full border-2 border-surface bg-ink" style={{ left: pct(m.value) }} />
    </div>
  );
}

const rangeText = (m: LabMarker) =>
  m.manualMarkers ? `Manual markers: ${m.manualMarkers.join(' / ')}` : m.min != null || m.max != null ? `${m.rangeLabel ?? 'Range'}: ${m.min ?? '–'} to ${m.max ?? '–'}` : 'No reference range';

function Labs() {
  const { labs } = useApp();
  const [adding, setAdding] = useState(false);
  const [remove, setRemove] = useState<LabPanel | null>(null);
  const newest = [...labs].reverse();
  const testosterone = newest.flatMap((p) => p.markers.filter((m) => m.name === 'Total Testosterone').map((m) => ({ p, m })));
  return (
    <>
      {testosterone.length > 0 && (
        <Card title="Total testosterone history" info="labs">
          <ul className="divide-y divide-line text-sm">
            {testosterone.map(({ p, m }) => (
              <li key={p.id} className="py-2">
                <p className="flex justify-between gap-2"><span className="font-bold">{m.value} {m.unit}</span><Badge tone={toneOf(statusOf(m))}>{statusOf(m)}</Badge></p>
                <p className="text-muted">{p.dateLabel ?? fmtDate(p.date)} · {p.lab}</p>
                <p className="text-xs text-muted">{rangeText(m)}</p>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted">Different labs and scales, so deliberately not plotted on one axis.</p>
        </Card>
      )}
      <Button variant="primary" onClick={() => setAdding(!adding)}>{adding ? 'Close form' : 'Add New Blood Panel'}</Button>
      {adding && <AddPanel onDone={() => setAdding(false)} />}
      {newest.map((p, i) => (
        <Card key={p.id} title={p.lab} info={i === 0 && !testosterone.length ? 'labs' : undefined} right={<span className="text-xs whitespace-nowrap text-muted">{p.dateLabel ?? fmtDate(p.date)}</span>}>
          <ul className="space-y-3">
            {p.markers.map((m, i) => (
              <li key={i} className="text-sm">
                <p className="flex items-start justify-between gap-2"><span><span className="font-semibold">{m.name}</span>: {m.value} {m.unit}</span><Badge tone={toneOf(statusOf(m))}>{statusOf(m)}</Badge></p>
                <p className="text-xs text-muted">{rangeText(m)} {m.unit}</p>
                <RangeBar m={m} />
              </li>
            ))}
          </ul>
          <button type="button" className="mt-2 min-h-9 text-xs link" onClick={() => setRemove(p)}>Delete panel</button>
        </Card>
      ))}
      {remove && (
        <Modal title="Delete this panel?" actions={<><Button onClick={() => setRemove(null)}>Keep</Button><Button variant="danger" onClick={() => { void db.labs.delete(remove.id); setRemove(null); }}>Delete</Button></>}>
          <p>{remove.lab}, {fmtDate(remove.date)}. This cannot be undone without a backup.</p>
        </Modal>
      )}
    </>
  );
}

const blank = () => ({ name: '', value: '', unit: '', min: '', max: '' });

function AddPanel({ onDone }: { onDone: () => void }) {
  const { today } = useApp();
  const [lab, setLab] = useState('');
  const [date, setDate] = useState(today);
  const [rows, setRows] = useState([blank()]);
  const [error, setError] = useState('');
  const set = (i: number, k: keyof ReturnType<typeof blank>, v: string) => setRows((all) => all.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const save = async () => {
    const used = rows.filter((r) => r.name.trim() || r.value);
    if (!lab.trim() || !used.length) return setError('Enter a lab name and at least one marker.');
    if (used.some((r) => !r.name.trim() || num(r.value) == null || !r.unit.trim())) return setError('Each marker needs a name, value and unit.');
    if (used.some((r) => num(r.min) != null && num(r.max) != null && num(r.min)! >= num(r.max)!)) return setError('Range minimum must be below maximum.');
    await db.labs.add({
      id: crypto.randomUUID?.() ?? `lab-${Date.now()}`, lab: lab.trim(), date,
      markers: used.map((r) => JSON.parse(JSON.stringify({ name: r.name.trim(), value: num(r.value), unit: r.unit.trim(), min: num(r.min), max: num(r.max) }))),
    });
    onDone();
  };
  return (
    <Card title="New blood panel">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Lab name"><input value={lab} onChange={(e) => setLab(e.target.value)} /></Field>
        <Field label="Sample date"><input type="date" value={date} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} /></Field>
      </div>
      {rows.map((r, i) => (
        <fieldset key={i} className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-3">
          <Field label="Marker"><input value={r.name} list="markers" onChange={(e) => set(i, 'name', e.target.value)} /></Field>
          <NumberInput label="Value" value={r.value} onChange={(v) => set(i, 'value', v)} />
          <div className="col-span-2 grid grid-cols-3 gap-2">
            <Field label="Unit"><input value={r.unit} onChange={(e) => set(i, 'unit', e.target.value)} /></Field>
            <NumberInput label="Lab min" value={r.min} onChange={(v) => set(i, 'min', v)} />
            <NumberInput label="Lab max" value={r.max} onChange={(v) => set(i, 'max', v)} />
          </div>
        </fieldset>
      ))}
      <datalist id="markers">{['Total Testosterone', 'Free Testosterone', 'SHBG', 'Albumin'].map((m) => <option key={m} value={m} />)}</datalist>
      {error && <p className="mt-2 text-sm text-critical">■ {error}</p>}
      <div className="mt-3 flex gap-2">
        <Button onClick={() => setRows([...rows, blank()])}>Add marker</Button>
        <Button variant="primary" onClick={save}>Save panel</Button>
      </div>
    </Card>
  );
}
