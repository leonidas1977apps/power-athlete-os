import BugReport from '../components/BugReport';
import { AccountCard, AccountDetails } from '../components/Account';
import SleepTarget from '../components/SleepTarget';
import { sleepGoalFor } from '../lib/sleepGoal';
import SleepQuestions from '../components/SleepQuestions';
import { sleepAdvice } from '../engine/sleepHabits';
import ReminderSettingsCard from '../components/Reminders';
import { DevTools } from '../components/Tools';
import { eraseAll } from '../lib/eraseAll';
import { forceUpdate } from '../lib/update';
import DietPicker from '../components/DietPicker';
import { AllergyPicker, JointPicker } from '../components/Pickers';
import { jointLabel, soreOf, sorePatch } from '../engine/joints';
import { useEffect, useState, type ReactNode } from 'react';
import { useApp } from '../data';
import { buzz, chime } from '../lib/feel';
import { prefs } from '../lib/prefs';
import { db, patchState, saveConfig, seedConfig, type ConfigKey } from '../db';
import { Badge, Banner, Button, Card, Chip, Collapsible, Field, Modal, NumberInput, Segmented, SettingNumber, Toggle, num } from '../components/ui';
import InfoButton from '../components/Info';
import PhotoSettings from '../components/PhotoSettings';
import ChangeLog from '../components/ChangeLog';
import { exportCsv, exportJson, parseBackup, restoreBackup, type Backup } from '../backup';
import { dietPhase, mesoInfo } from '../engine/calendar';
import { scheduleIssues, slotFor } from '../engine/plan';
import { VERSION_LABEL } from '../lib/version';
import { getTextSize, getTheme, setTextSize, setTheme, TEXT_SIZES } from '../lib/theme';
import { guard, hidesNumbers } from '../engine/targets';
import { shapeError } from '../engine/shape';
import { addDays, diffDays, fmtDate, mondayOf } from '../engine/dates';
import type { DayMode, DietBreakEvent, Exercise, Nutrition, Protocol, Slot, SupplementBlock, SupplementItem } from '../types';

export default function Settings() {
  return (
    <>
      <p className="text-sm text-muted">Your login, your plan and how the app behaves.</p>
      <AccountCard />
      <AccountDetails />
      <header className="pt-4">
        <h2 className="text-2xl font-black">Your plan</h2>
        <p className="text-sm text-muted">Your goal, your week and what shapes them.</p>
      </header>
      <Card title="Your profile and goals" info="dailyGoal">
        <p className="mb-3 text-sm text-muted">Change your weight, goal, activity or eating pattern and your targets are worked out again.</p>
        <a href="#setup" className="inline-block min-h-11 content-center rounded-xl bg-volt px-4 py-2 text-sm font-bold text-on-volt">Run setup again</a>
        <OwnTarget />
        <Allergies />
      </Card>
      <SleepHabitsCard />
      <Calendar />
      <Schedule />
      <Sessions />
      <SupplementEditor />
      <Rehab />
      <Profile />
      <Rules />
      <FoodEditor />

      <header className="pt-4">
        <h2 className="text-2xl font-black">Settings</h2>
        <p className="text-sm text-muted">How the app behaves on this device. Your records are stored only here.</p>
      </header>
      <div data-find="reminders"><ReminderSettingsCard /></div>
      <div data-find="sound"><SoundAndFeel /></div>
      <Appearance />
      <PhotoSettings />
      <div data-find="backup"><Backups /></div>
      <Advanced />
      <div data-find="bug"><BugReport /></div>
      <ChangeLog />
      <DevTools />
    </>
  );
}

function SleepHabitsCard() {
  const { state } = useApp();
  const profile = state.profile;
  if (!profile) return null;
  const advice = sleepAdvice(profile.sleep);
  return (
    <Collapsible info="sleepHabits" title="Sleep habits" summary={advice.length ? 'Some things to try' : profile.sleep ? 'No concerns noted' : 'Three quick questions'}>
      <Field label="Usual bedtime"><input type="time" value={profile.bedtime} onChange={(e) => e.target.value && void patchState({ profile: { ...profile, bedtime: e.target.value } })} /></Field>
      <SleepTarget value={sleepGoalFor(state.sleepGoal, profile.age)} age={profile.age} onChange={(sleepGoal) => void patchState({ sleepGoal })} />
      <p className="text-xs text-muted">Nights that reach this count towards your Sleep badges. {profile.age < 18 ? 'Teenagers are usually advised 8 to 10 hours.' : 'Adults are usually advised 7 to 9 hours.'}</p>
      <SleepQuestions value={profile.sleep} onChange={(sleep) => void patchState({ profile: { ...profile, sleep } })} />
      {advice.length > 0 && <ul className="list-disc space-y-1 pl-5 text-sm">{advice.map((t) => <li key={t}>{t}</li>)}</ul>}
      <p className="text-xs text-muted">General public-health guidance, not a diagnosis. Screens-off and last-drink reminders are under Reminders below; check their times if you change your bedtime.</p>
    </Collapsible>
  );
}

function Allergies() {
  const { state } = useApp();
  const profile = state.profile;
  if (!profile) return null;
  return (
    <div className="mt-4 border-t border-line pt-3">
      <DietPicker value={profile.diet} onChange={(diet) => void patchState({ profile: { ...profile, diet } })} />
      <p className="mt-3 mb-2 text-sm font-bold">Allergies and intolerances</p>
      <AllergyPicker value={profile.allergens} onChange={(allergens) => void patchState({ profile: { ...profile, allergens } })} />
    </div>
  );
}

function OwnTarget() {
  const { state } = useApp();
  const profile = state.profile;
  if (!profile || guard(profile).hideNumbers) return null;
  return (
    <div className="mt-3">
      <SettingNumber label="Your own daily calorie target (0 to work it out for you)" value={profile.kcalTarget ?? 0}
        onCommit={(n) => void patchState({ profile: { ...profile, kcalTarget: n > 0 ? Math.round(Math.min(n, 6000)) : undefined } })} />
    </div>
  );
}

function Appearance() {
  const [theme, choose] = useState(getTheme);
  const [size, setSize] = useState(getTextSize);
  const [simple, setSimple] = useState(prefs.simple);
  const { state } = useApp();
  return (
    <Card title="Appearance">
      <Segmented label="Appearance" options={[{ value: 'auto', label: 'Auto' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} value={theme} onChange={(t) => { setTheme(t); choose(t); }} />
      <div className="mt-2">
        <p className="mb-1 text-sm font-semibold">Text and button size</p>
        <Segmented label="Text and button size" options={TEXT_SIZES} value={size} onChange={(x) => { setTextSize(x); setSize(x); }} />
        <div className="mt-3" />
        <Toggle label="Simplified view" hint="Today shows rings and tiles in place of bars and bar charts. The figures are the same." checked={simple} onChange={(on) => { prefs.setSimple(on); setSimple(on); }} />
        <Toggle label="Athlete tracking" hint="Scan devices, body composition, Lumen, supplements and meal order." checked={state.extras !== false} onChange={(extras) => void patchState({ extras })} />
      </div>
    </Card>
  );
}

function SoundAndFeel() {
  const [chimes, setChimes] = useState(prefs.chimes);
  const [shake, setShake] = useState(prefs.buzz);
  const [party, setParty] = useState(prefs.party);
  return (
    <Card title="Sound and feel">
      <Toggle label="Sounds" hint="Short, quiet notes when you save, finish a goal or reach a milestone. Off to start, as the app cannot tell whether your phone is on silent." checked={chimes}
        onChange={(on) => { prefs.setChimes(on); setChimes(on); if (on) chime('goal'); }} />
      <Toggle label="Vibration" hint="A short buzz for the same moments. Some phones ignore it." checked={shake}
        onChange={(on) => { prefs.setBuzz(on); setShake(on); if (on) buzz('goal'); }} />
      <Toggle label="Celebrations" hint="A full screen for a completed day, a long streak or your target weight. Off: a short message instead." checked={party}
        onChange={(on) => { prefs.setParty(on); setParty(on); }} />
    </Card>
  );
}

function ConfirmButton({ label, message, onConfirm }: { label: string; message: string; onConfirm: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>{label}</Button>
      {open && (
        <Modal title={label} actions={<><Button onClick={() => setOpen(false)}>Cancel</Button><Button variant="danger" onClick={() => { setOpen(false); onConfirm(); }}>Yes, do it</Button></>}>
          <p>{message}</p>
        </Modal>
      )}
    </>
  );
}

/** Commits on blur. */
function Text({ label, value, onCommit, type = 'text' }: { label: string; value: string; onCommit: (v: string) => void; type?: string }) {
  return (
    <Field label={label}>
      <input key={value} type={type} defaultValue={value} onBlur={(e) => e.target.value !== value && e.target.value.trim() !== '' && onCommit(e.target.value)} />
    </Field>
  );
}

const Grid = ({ children }: { children: ReactNode }) => <div className="grid grid-cols-2 gap-3">{children}</div>;

function useProtocol() {
  const { protocol } = useApp();
  const edit = (change: (p: Protocol) => void) => {
    const next = structuredClone(protocol);
    change(next);
    void saveConfig('protocol', next);
  };
  return [protocol, edit] as const;
}

function Backups() {
  const { state, today } = useApp();
  const [pending, setPending] = useState<Backup | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  useEffect(() => { navigator.storage?.persisted?.().then(setPersisted); }, []);
  const stale = !state.lastBackup || diffDays(today, state.lastBackup) >= 7;
  const run = (job: () => Promise<unknown>, done?: string) => job().then(() => done && setMessage({ ok: true, text: done }), (e) => setMessage({ ok: false, text: (e as Error).message }));

  return (
    <section className="rounded-2xl border border-line bg-surface p-4">
      <div className="mb-1 flex items-center gap-1.5">
        <h2 className="text-sm font-bold uppercase">Backup and restore</h2>
        <InfoButton topic="backups" />
      </div>
      <p className="mb-3 text-sm text-muted">{state.lastBackup ? `Last JSON backup: ${fmtDate(state.lastBackup)}.` : 'No backup yet.'} {stale && <span className="text-warn">▲ Back up weekly: your data exists only on this device.</span>}</p>
      <div className="grid gap-2">
        <Button variant="primary" onClick={() => run(exportJson)}>Export Full Backup (JSON)</Button>
        <Button onClick={() => run(exportCsv)}>Export Daily Logs (CSV)</Button>
        <Field label="Import Backup or private profile (JSON)">
          <input type="file" accept="application/json,.json" onChange={async (e) => {
            const input = e.target;
            const file = input.files?.[0];
            if (!file) return;
            try {
              setPending(parseBackup(await file.text()));
              setMessage(null);
            } catch (err) {
              setMessage({ ok: false, text: (err as Error).message });
            }
            input.value = '';
          }} />
        </Field>
      </div>
      {message && <p role="status" className={`mt-2 text-sm ${message.ok ? 'text-volt' : 'text-critical'}`}>{message.text}</p>}
      {persisted != null && <p className="mt-2 text-xs text-muted">{persisted ? '✓ Storage is marked persistent.' : 'Storage is not marked persistent by this browser; install to the home screen and keep backups.'}</p>}
      <p className="mt-2 text-xs text-muted">{VERSION_LABEL} · built {__BUILD__}</p>
      {pending && (
        <Modal title={pending.kind === 'profile' ? 'Add your private profile?' : 'Replace everything with this backup?'} actions={<><Button onClick={() => setPending(null)}>Cancel</Button><Button variant={pending.kind === 'profile' ? 'primary' : 'danger'} onClick={() => { const b = pending; setPending(null); void run(() => restoreBackup(b), b.kind === 'profile' ? 'Profile added.' : 'Backup restored.'); }}>{pending.kind === 'profile' ? 'Add profile' : 'Replace'}</Button></>}>
          {pending.kind === 'profile' ? (
            <p>Adds your reference notes, food results and {pending.labs.length} lab panels, and replaces your profile targets. Daily logs and scans are kept.</p>
          ) : (
            <>
              <p>Backup from {fmtDate(pending.exportedAt.slice(0, 10))}: {pending.daily.length} daily logs, {pending.scans.length} scans, {pending.labs.length} lab panels.</p>
              <p className="text-warn">All current data on this device will be overwritten. Export it first if you want to keep it.</p>
            </>
          )}
        </Modal>
      )}
    </section>
  );
}

function Calendar() {
  const { state, today } = useApp();
  const [protocol, edit] = useProtocol();
  const phase = dietPhase(today, state, protocol);
  const [start, setStart] = useState(addDays(today, 7));
  const [days, setDays] = useState(String(protocol.dietBreak.breakDays));
  const weeks = Array.from({ length: 16 }, (_, i) => addDays(mondayOf(today), i * 7));
  const clampDays = (n: number) => Math.min(14, Math.max(7, Math.round(n)));
  const addBreak = (from: string, length: number, reason: string) => {
    const event: DietBreakEvent = { id: `manual-${Date.now()}`, start: from, days: length, reason };
    void patchState({ dietBreaks: [...state.dietBreaks, event] });
  };
  const endNow = () => {
    const length = diffDays(today, phase.nextStart) + 1;
    const dietBreaks = phase.eventId
      ? state.dietBreaks.map((e) => (e.id === phase.eventId ? { ...e, days: length } : e))
      : [...state.dietBreaks, { id: `manual-${Date.now()}`, start: phase.nextStart, days: length, reason: phase.reason }];
    void patchState({ dietBreaks });
  };

  return (
    <Collapsible info="scheduler" title="Deload and diet-break scheduler" summary={phase.inBreak ? 'Diet break in progress' : `Next break ${fmtDate(phase.nextStart)}`}>
      <Field label="Programme start (day 1, snaps to Monday)">
        <input type="date" value={state.programmeStart} onChange={(e) => e.target.value && patchState({ programmeStart: mondayOf(e.target.value) })} />
      </Field>
      <div>
        <p className="mb-1 text-xs font-semibold text-muted">Weeks of deficit before a diet break</p>
        <Segmented label="Deficit weeks" options={[6, 7, 8]} value={protocol.dietBreak.deficitWeeks} onChange={(n) => edit((p) => { p.dietBreak.deficitWeeks = n; })} />
      </div>
      <Grid>
        <SettingNumber label="Break length (7 to 14 days)" value={protocol.dietBreak.breakDays} onCommit={(n) => edit((p) => { p.dietBreak.breakDays = clampDays(n); })} />
        <SettingNumber label="Deload set cut (40 to 50%)" value={protocol.mesocycle.deloadSetCutPct} onCommit={(n) => edit((p) => { p.mesocycle.deloadSetCutPct = Math.min(50, Math.max(40, n)); })} />
      </Grid>
      <Field label="Maintenance calorie estimate (kcal, yours to set)">
        <input inputMode="numeric" key={protocol.dietBreak.maintenanceKcal ?? 'none'} defaultValue={protocol.dietBreak.maintenanceKcal ?? ''} onBlur={(e) => edit((p) => { p.dietBreak.maintenanceKcal = num(e.target.value) || null; })} />
      </Field>

      <h3 className="pt-2 text-sm font-bold">Next 16 weeks</h3>
      <ul className="divide-y divide-line text-sm">
        {weeks.map((w) => {
          const meso = mesoInfo(w, state, protocol);
          const breakDays = Array.from({ length: 7 }, (_, i) => dietPhase(addDays(w, i), state, protocol).inBreak).filter(Boolean).length;
          const scheduled = meso.week === protocol.mesocycle.deloadWeek;
          return (
            <li key={w} className="flex min-h-11 items-center justify-between gap-2">
              <span>{fmtDate(w, { day: 'numeric', month: 'short' })} <span className="text-muted">· wk {meso.week}</span></span>
              <span className="flex items-center gap-2">
                {meso.isDeload && <Badge tone="warn">Deload</Badge>}
                {breakDays > 0 && <Badge tone="good">Break {breakDays} d</Badge>}
                {!scheduled && (
                  <button type="button" className="min-h-9 text-xs link" onClick={() => patchState({ extraDeloadWeeks: meso.manual ? state.extraDeloadWeeks.filter((x) => x !== w) : [...state.extraDeloadWeeks, w] })}>
                    {meso.manual ? 'Remove deload' : 'Add deload'}
                  </button>
                )}
              </span>
            </li>
          );
        })}
      </ul>

      <h3 className="pt-2 text-sm font-bold">Diet breaks</h3>
      {phase.inBreak
        ? <Button onClick={endNow}>End this break after today</Button>
        : <Button onClick={() => addBreak(today, protocol.dietBreak.breakDays, 'Manual break')}>Start a break today</Button>}
      <Grid>
        <Field label="Plan a break from"><input type="date" min={today} value={start} onChange={(e) => e.target.value && setStart(e.target.value)} /></Field>
        <NumberInput label="Days (7 to 14)" value={days} onChange={setDays} />
      </Grid>
      <Button onClick={() => addBreak(start, clampDays(num(days) ?? protocol.dietBreak.breakDays), 'Manual break')}>Add break</Button>
      <ul className="divide-y divide-line text-sm">
        {state.dietBreaks.filter((e) => !e.cancelled).map((e) => (
          <li key={e.id} className="flex items-center justify-between gap-2 py-2">
            <span>{fmtDate(e.start)} · {e.days} days<span className="block text-xs text-muted">{e.reason}</span></span>
            {e.start >= today && <Button onClick={() => patchState({ dietBreaks: state.dietBreaks.map((x) => (x.id === e.id ? { ...x, cancelled: true } : x)) })}>Cancel</Button>}
          </li>
        ))}
      </ul>
    </Collapsible>
  );
}

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const NUTRITIONS: [Nutrition, string][] = [['18:6', '18:6'], ['16:8', '16:8'], ['omad', 'OMAD'], ['fast', '36 to 40 h fast'], ['refeed', 'Re-feed']];

function Schedule() {
  const [protocol, edit] = useProtocol();
  const issues = scheduleIssues(protocol);
  const set = (day: number, patch: Partial<Slot>) => edit((p) => { p.schedule = Array.from({ length: 14 }, (_, i) => (i + 1 === day ? { ...slotFor(p, day), ...patch } : slotFor(p, i + 1))); });
  return (
    <Collapsible info="schedule" title="14-day A/B schedule" summary={issues.length ? `▲ ${issues.length} conflict${issues.length > 1 ? 's' : ''}` : 'No conflicts'}>
      {issues.length > 0 && <Banner tone="warn" title="Schedule conflicts"><ul className="list-disc pl-5">{issues.map((i) => <li key={i}>{i}</li>)}</ul></Banner>}
      {Array.from({ length: 14 }, (_, i) => {
        const s = slotFor(protocol, i + 1);
        return (
          <fieldset key={s.day} className="border-t border-line pt-2">
            <legend className="text-sm font-bold">Week {i < 7 ? 'A' : 'B'} · {DAY_NAMES[i % 7]} (day {s.day})</legend>
            <div className="grid grid-cols-2 gap-2">
              <select className="col-span-2" aria-label={`Day ${s.day} session`} value={s.session} onChange={(e) => set(s.day, { session: e.target.value })}>
                {Object.entries(protocol.sessions).map(([k, x]) => <option key={k} value={k}>{x.kind === 'lift' ? `Session ${k}` : x.title}</option>)}
              </select>
              <select aria-label={`Day ${s.day} intensity`} value={s.intensity} onChange={(e) => set(s.day, { intensity: e.target.value as Slot['intensity'] })}>
                <option value="L">Low</option><option value="M">Med</option><option value="H">High</option>
              </select>
              <select aria-label={`Day ${s.day} nutrition`} value={s.nutrition} onChange={(e) => set(s.day, { nutrition: e.target.value as Nutrition })}>
                {NUTRITIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
          </fieldset>
        );
      })}
      <ConfirmButton label="Reset schedule" message="Restore the original 14-day pattern?" onConfirm={() => edit((p) => { p.schedule = seedConfig().protocol.schedule; })} />
    </Collapsible>
  );
}

function Sessions() {
  const [protocol, edit] = useProtocol();
  return (
    <Collapsible info="sessions" title="Sessions and prehab" summary="Exercises, sets, reps and joint-friendly swaps">
      {Object.entries(protocol.sessions).map(([key, session]) => (
        <details key={key} className="border-t border-line pt-2">
          <summary className="min-h-9 cursor-pointer text-sm font-bold">{session.title}</summary>
          <div className="space-y-2 pt-2">
            <Text label="Title" value={session.title} onCommit={(v) => edit((p) => { p.sessions[key].title = v; })} />
            <Text label="Summary" value={session.summary} onCommit={(v) => edit((p) => { p.sessions[key].summary = v; })} />
            {session.kind === 'lift' && session.exercises.map((ex, i) => {
              const change = (patch: Partial<Exercise>) => edit((p) => { Object.assign(p.sessions[key].exercises[i], patch); });
              return (
                <div key={`${i}-${ex.name}`} className="space-y-2 rounded-xl bg-raised p-2">
                  <Text label="Exercise" value={ex.name} onCommit={(name) => change({ name })} />
                  <Grid>
                    <SettingNumber label="Sets (compounds max 3)" value={ex.sets} onCommit={(n) => change({ sets: Math.min(3, Math.max(1, Math.round(n))) })} />
                    <Text label="Reps" value={ex.reps} onCommit={(reps) => change({ reps })} />
                  </Grid>
                  <Text label="Joint-friendly swap" value={ex.sub ?? ''} onCommit={(sub) => change({ sub })} />
                  <Field label="Region">
                    <select value={ex.region} onChange={(e) => change({ region: e.target.value as Exercise['region'] })}>
                      <option value="upper">Upper</option><option value="lower">Lower</option><option value="core">Core</option>
                    </select>
                  </Field>
                  <Toggle label="Prehab" checked={!!ex.prehab} onChange={(prehab) => change({ prehab })} />
                  <ConfirmButton label="Remove exercise" message={`Remove ${ex.name}?`} onConfirm={() => edit((p) => { p.sessions[key].exercises.splice(i, 1); })} />
                </div>
              );
            })}
            {session.kind === 'lift' && <Button onClick={() => edit((p) => { p.sessions[key].exercises.push({ name: 'New exercise', sets: 2, reps: '10', region: 'core' }); })}>Add exercise</Button>}
          </div>
        </details>
      ))}
      <ConfirmButton label="Reset sessions" message="Restore the original sessions and exercises?" onConfirm={() => edit((p) => { p.sessions = seedConfig().protocol.sessions; })} />
    </Collapsible>
  );
}

const MODES: [DayMode, string][] = [['fed', 'Fed'], ['omad', 'OMAD'], ['fast', 'Fast'], ['refeed', 'Re-feed'], ['deload', 'Deload']];

function SupplementEditor() {
  const { supplements } = useApp();
  const write = (change: (blocks: SupplementBlock[]) => void) => {
    const next = structuredClone(supplements);
    change(next.blocks);
    void saveConfig('supplements', next);
  };
  const edit = (b: number, change: (items: SupplementItem[]) => void) => write((blocks) => change(blocks[b].items));
  const item = (): SupplementItem => ({ id: `custom-${crypto.randomUUID()}`, name: 'New item', dose: 'Set dose', modes: ['fed', 'omad', 'refeed', 'deload'] });
  const addTime = (title: string, trainingOnly: boolean) => write((blocks) => { blocks.push({ id: `custom-${crypto.randomUUID()}`, time: '', title, note: '', trainingOnly, items: [item()] }); });
  return (
    <Collapsible info="matrix" title="Supplement matrix" summary="Doses, timing blocks and which day modes show each item">
      {supplements.blocks.map((block, b) => (
        <details key={block.id} className="border-t border-line pt-2">
          <summary className="min-h-9 cursor-pointer text-sm font-bold">{[block.time, block.title].filter(Boolean).join(' · ')}</summary>
          <div className="space-y-2 pt-2">
            <Grid>
              <Text label="Called" value={block.title} onCommit={(v) => write((x) => { x[b].title = v; })} />
              <Text label="Time (optional)" value={block.time} onCommit={(v) => write((x) => { x[b].time = v; })} />
            </Grid>
            <Toggle label="Training days only" checked={!!block.trainingOnly} onChange={(v) => write((x) => { x[b].trainingOnly = v; })} />
            {block.items.map((item, i) => (
              <div key={item.id} className="space-y-2 rounded-xl bg-raised p-2">
                <Grid>
                  <Text label="Name" value={item.name} onCommit={(v) => edit(b, (x) => { x[i].name = v; })} />
                  <Text label="Dose" value={item.dose} onCommit={(v) => edit(b, (x) => { x[i].dose = v; })} />
                </Grid>
                <div className="flex flex-wrap gap-1">
                  {MODES.map(([m, label]) => (
                    <Chip key={m} on={item.modes.includes(m)} onClick={() => edit(b, (x) => { x[i].modes = x[i].modes.includes(m) ? x[i].modes.filter((y) => y !== m) : [...x[i].modes, m]; })}>{label}</Chip>
                  ))}
                </div>
                <Toggle label="Active" checked={item.enabled !== false} onChange={(v) => edit(b, (x) => { x[i].enabled = v; })} />
                <ConfirmButton label="Remove item" message={`Remove ${item.name}?`} onConfirm={() => edit(b, (x) => { x.splice(i, 1); })} />
              </div>
            ))}
            <Button onClick={() => edit(b, (x) => { x.push(item()); })}>Add item</Button>
            <ConfirmButton label="Remove this time" message={`Remove ${block.title} and everything in it?`} onConfirm={() => write((x) => { x.splice(b, 1); })} />
          </div>
        </details>
      ))}
      <div className="flex flex-wrap gap-2 border-t border-line pt-3">
        <Button onClick={() => addTime('Before training', true)}>Add “Before training”</Button>
        <Button onClick={() => addTime('New time', false)}>Add another time</Button>
      </div>
      <ConfirmButton label="Reset supplements" message="Restore the original supplement matrix?" onConfirm={() => saveConfig('supplements', seedConfig().supplements)} />
    </Collapsible>
  );
}

function Rehab() {
  const { state } = useApp();
  const [protocol, edit] = useProtocol();
  const sore = soreOf(state);
  return (
    <Collapsible info="rehab" title="Protect sore joints" summary={sore.length ? sore.map(jointLabel).join(', ') : 'None'}>
      <JointPicker value={sore} onToggle={(j) => void patchState(sorePatch(sore.includes(j) ? sore.filter((x) => x !== j) : [...sore, j]))} />
      <Text label="Lower-body conditioning swap" value={protocol.rehab.lowerActivity} onCommit={(v) => edit((p) => { p.rehab.lowerActivity = v; })} />
      <Text label="Upper-body conditioning swap" value={protocol.rehab.upperActivity} onCommit={(v) => edit((p) => { p.rehab.upperActivity = v; })} />
      <Text label="Your recovery routine (separate with ;)" value={protocol.rehab.reminders.join('; ')} onCommit={(v) => edit((p) => { p.rehab.reminders = v.split(';').map((x) => x.trim()).filter(Boolean); })} />
      <p className="text-sm text-muted">Shown with sore joints and on amber days. Never shown under 18, in pregnancy or with a medical condition.</p>
    </Collapsible>
  );
}

function Profile() {
  const { athlete, state } = useApp();
  const edit = (change: (a: typeof athlete) => void) => {
    const next = structuredClone(athlete);
    change(next);
    void saveConfig('athlete', next);
  };
  // These are all body figures, so none are shown after an eating disorder history.
  if (hidesNumbers(state.profile)) return null;
  return (
    <Collapsible info="profile" title="Athlete profile and targets" summary={athlete.target.weightKg ? `Target ${athlete.target.weightKg} kg` : 'No targets set'}>
      <p className="text-sm text-muted">0 means not set.</p>
      <Grid>
        <Text label="Name" value={athlete.name} onCommit={(v) => edit((a) => { a.name = v; })} />
        <SettingNumber label="Anchor weight until your first weigh-in (kg)" value={athlete.baselineWeightKg} onCommit={(n) => edit((a) => { a.baselineWeightKg = n; })} />
        <SettingNumber label="Phase target (kg)" value={athlete.phaseTargetKg} onCommit={(n) => edit((a) => { a.phaseTargetKg = n; })} />
        <SettingNumber label="Ultimate weight (kg)" value={athlete.target.weightKg} onCommit={(n) => edit((a) => { a.target.weightKg = n; })} />
        <SettingNumber label="Goal body fat (%)" value={athlete.target.bodyFatPct} onCommit={(n) => edit((a) => { a.target.bodyFatPct = n; })} />
        <SettingNumber label="Goal visceral fat" value={athlete.target.visceralFat} onCommit={(n) => edit((a) => { a.target.visceralFat = n; })} />
        <SettingNumber label="Lean mass floor (kg)" value={athlete.target.leanMassFloorKg} onCommit={(n) => edit((a) => { a.target.leanMassFloorKg = n; })} />
        <SettingNumber label="Gravity Well low (kg)" value={athlete.gravityWell.lowKg} onCommit={(n) => edit((a) => { a.gravityWell.lowKg = n; })} />
        <SettingNumber label="Gravity Well high (kg)" value={athlete.gravityWell.highKg} onCommit={(n) => edit((a) => { a.gravityWell.highKg = n; })} />
        <SettingNumber label="Body water alert below (%)" value={athlete.hydration.alertBelowPct} onCommit={(n) => edit((a) => { a.hydration.alertBelowPct = n; })} />
      </Grid>
    </Collapsible>
  );
}

function Rules() {
  const [protocol, edit] = useProtocol();
  // The protocol caps an extended fast at 40 h; settings can shorten it, never lengthen it.
  const capped = (key: string, n: number) => (key === 'fasting' ? Math.min(n, 40) : n);
  const group = <K extends 'readiness' | 'validation' | 'fasting'>(key: K, fields: [keyof Protocol[K] & string, string][]) => (
    <Grid>
      {fields.map(([f, label]) => (
        <SettingNumber key={f} label={label} value={protocol[key][f] as number} onCommit={(n) => edit((p) => { (p[key] as unknown as Record<string, number>)[f] = capped(key, n); })} />
      ))}
    </Grid>
  );
  return (
    <Collapsible info="rules" title="Rules and thresholds" summary="Readiness, input checks, fasting, protein, windows">
      <h3 className="text-sm font-bold">Readiness</h3>
      {group('readiness', [['greenSleepMin', 'Green sleep from (min)'], ['redSleepBelowMin', 'Red sleep below (min)'], ['greenHrvMs', 'Green HRV from (ms)'], ['redHrvBelowMs', 'Red HRV below (ms)'], ['hrvDropTolerancePct', 'HRV drop vs 7-day avg (%)']])}
      <h3 className="text-sm font-bold">Confirm or Fix limits</h3>
      {group('validation', [['caloriesMax', 'Calories above'], ['sleepMinMinutes', 'Sleep below (min)'], ['sleepMaxMinutes', 'Sleep above (min)'], ['weightSwingKg', 'Weight swing in 24 h (kg)'], ['hrvMin', 'HRV below (ms)'], ['hrvMax', 'HRV above (ms)']])}
      <h3 className="text-sm font-bold">Fasting</h3>
      {group('fasting', [['targetHours', 'Target hours'], ['maxHours', 'Maximum hours'], ['electrolyteAfterHours', 'Electrolytes after (h)']])}
      <h3 className="text-sm font-bold">Protein (g)</h3>
      <Grid>
        {(['training', 'rest'] as const).flatMap((k) => [0, 1].map((i) => (
          <SettingNumber key={k + i} label={`${k === 'training' ? 'Training' : 'OMAD / rest'} ${i ? 'max' : 'min'}`} value={protocol.protein[k][i]} onCommit={(n) => edit((p) => { p.protein[k][i] = n; })} />
        )))}
      </Grid>
      <h3 className="text-sm font-bold">Eating windows and caffeine</h3>
      <Grid>
        {(['18:6', '16:8', 'omad'] as const).flatMap((k) => (['start', 'end'] as const).map((edge) => (
          <Text key={k + edge} type="time" label={`${k.toUpperCase()} ${edge}`} value={protocol.windows[k][edge]} onCommit={(v) => edit((p) => { p.windows[k][edge] = v; })} />
        )))}
        <Text type="time" label="Caffeine cut-off (16:00 or earlier)" value={protocol.caffeineCutoff} onCommit={(v) => edit((p) => { p.caffeineCutoff = v > '16:00' ? '16:00' : v; })} />
      </Grid>
    </Collapsible>
  );
}

function FoodEditor() {
  const { foods } = useApp();
  const [q, setQ] = useState('');
  const [name, setName] = useState('');
  const [uml, setUml] = useState('');
  const save = (list: typeof foods.foods) => saveConfig('foods', { ...foods, foods: list });
  const shown = q.trim() ? foods.foods.filter((f) => f.name.toLowerCase().includes(q.trim().toLowerCase())) : [];
  return (
    <Collapsible info="foodList" title="Food list" summary={`${foods.foods.length} foods`}>
      <input type="search" aria-label="Find a food to edit" placeholder="Find a food to edit" value={q} onChange={(e) => setQ(e.target.value)} />
      {shown.map((f) => (
        <div key={f.name} className="space-y-2 rounded-xl bg-raised p-2">
          <SettingNumber label={`${f.name} (score)`} value={f.uml} onCommit={(n) => save(foods.foods.map((x) => (x.name === f.name ? { ...x, uml: n } : x)))} />
          <ConfirmButton label="Remove food" message={`Remove ${f.name} from the list?`} onConfirm={() => save(foods.foods.filter((x) => x.name !== f.name))} />
        </div>
      ))}
      <Grid>
        <Field label="New food"><input value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <NumberInput label="Score (30+ avoid, 0 preferred)" value={uml} onChange={setUml} />
      </Grid>
      <Button disabled={!name.trim() || num(uml) == null || foods.foods.some((f) => f.name.toLowerCase() === name.trim().toLowerCase())}
        onClick={() => { void save([...foods.foods, { name: name.trim(), uml: num(uml)!, group: 'Other' }]); setName(''); setUml(''); }}>Add food</Button>
      <ConfirmButton label="Reset food list" message="Restore the default food list? A private profile would need importing again." onConfirm={() => saveConfig('foods', seedConfig().foods)} />
    </Collapsible>
  );
}

/** For anyone who would not think to pull the screen down. */
function AppUpdate() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const check = async () => {
    setBusy(true);
    setMessage('Checking…');
    try {
      const result = await forceUpdate();
      setMessage(result === 'current' ? '✓ You have the latest version.' : 'New version found. Restarting…');
      if (result === 'current') setBusy(false);
    } catch {
      setMessage('▲ Could not check. Connect to the internet and try again.');
      setBusy(false);
    }
  };
  return (
    <div>
      <h3 className="mb-2 text-sm font-bold">App updates</h3>
      <Button variant="primary" className="w-full" disabled={busy} onClick={check}>Check for updates</Button>
      <p role="status" className="mt-2 text-sm">{message}</p>
      <p className="text-xs text-muted">{VERSION_LABEL}, built {__BUILD__}. Updating keeps your records.</p>
    </div>
  );
}

const SECTIONS = ['athlete', 'genetics', 'foods', 'supplements', 'protocol'] as const satisfies readonly ConfigKey[];

function Advanced() {
  const app = useApp();
  const [key, setKey] = useState<(typeof SECTIONS)[number]>('protocol');
  const [draft, setDraft] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const text = draft ?? JSON.stringify(app[key], null, 2);
  const save = async () => {
    try {
      const value = JSON.parse(text);
      const problem = shapeError(seedConfig()[key], value, key);
      if (problem) throw new Error(problem);
      await saveConfig(key, value);
      setDraft(null);
      setMessage({ ok: true, text: 'Saved.' });
    } catch (e) {
      setMessage({ ok: false, text: `Not saved: ${(e as Error).message}` });
    }
  };
  return (
    <Collapsible info="advanced" title="Advanced settings" summary="App updates, and every stored value">
      <AppUpdate />
      <h3 className="border-t border-line pt-3 text-sm font-bold">Edit all seed data</h3>
      <Field label="Section">
        <select value={key} onChange={(e) => { setKey(e.target.value as typeof key); setDraft(null); setMessage(null); }}>
          {SECTIONS.map((s) => <option key={s}>{s}</option>)}
        </select>
      </Field>
      <textarea aria-label={`${key} JSON`} rows={14} spellCheck={false} autoCapitalize="off" autoCorrect="off" className="font-mono" style={{ fontSize: 16 }} value={text} onChange={(e) => { setDraft(e.target.value); setMessage(null); }} />
      {message && <p role="status" className={`text-sm ${message.ok ? 'text-volt' : 'text-critical'}`}>{message.text}</p>}
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" disabled={draft == null} onClick={save}>Save JSON</Button>
        <ConfirmButton label="Reset section" message={`Restore the original ${key} data?`} onConfirm={() => { void saveConfig(key, seedConfig()[key]); setDraft(null); }} />
        <ConfirmButton label="Erase all data" message="Deletes every log, scan, lab panel and setting on this device, then restores the original seed data. Export a backup first." onConfirm={() => void eraseAll()} />
      </div>
    </Collapsible>
  );
}
