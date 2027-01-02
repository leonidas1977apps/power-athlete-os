import type { AppState, DayMode, Daily, Exercise, Genetics, Intensity, Nutrition, Protocol, Session, SessionKey, Slot } from '../types';
import { demoFor } from '../content/demos';
import { dietPhase, mesoInfo, type DietPhase, type Meso } from './calendar';
import { addDays, diffDays, localDate } from './dates';
import type { Level } from './readiness';
import { guard, recoveryReminders } from './targets';
import { STARTER_EFFORT, STARTER_NOTES, starterReason, starterSession } from './starter';
import { adapt, soreOf } from './joints';
import { activeInjuries, injuryJoints, injurySide, muscleRest } from './journal';
import { dnaPlan, type Effect } from './dnaPlan';

export interface PlannedExercise extends Exercise { swappedFor?: string; caution?: string; plannedSets: number }
/** Every lifting day ends with some easy steady cardio. */
export const CARDIO_MINUTES = 20;

/** A working estimate from what is planned: warm-up, about three minutes a set with its rest, then any cardio. */
export const sessionMinutes = (sets: number, cardio = 0) => Math.round((8 + sets * 3 + cardio) / 5) * 5;

export interface DayPlan {
  date: string;
  meso: Meso;
  diet: DietPhase;
  slot: Slot;
  nutrition: Nutrition;
  mode: DayMode;
  sessionKey: SessionKey;
  session: Session;
  intensity: Intensity;
  exercises: PlannedExercise[];
  trainingDay: boolean;
  protein: number[] | null;
  notes: string[];
  /** Minutes of easy steady cardio that follow the lifting. */
  cardio?: number;
  /** What the DNA report adds to this day, each with the finding it came from. */
  dna: Effect[];
}

export const slotFor = (protocol: Protocol, day: number): Slot =>
  protocol.schedule.find((s) => s.day === day) ?? { day, session: 'rest', intensity: 'L', nutrition: '18:6' };

const EXTENDED_FAST_HOURS = 30;

/** What the fasting timer says about `date`, overriding the calendar. */
export function fastOverride(date: string, today: string, state: AppState, protocol: Protocol): 'fast' | 'refeed' | null {
  if (date !== today) return null;
  if (state.activeFast) {
    const started = new Date(state.activeFast.startedAt);
    const hours = (Date.now() - started.getTime()) / 3_600_000;
    if (hours >= protocol.fasting.electrolyteAfterHours || state.activeFast.targetHours >= EXTENDED_FAST_HOURS && localDate(started) < date) return 'fast';
  }
  if (state.lastFast && localDate(new Date(state.lastFast.endedAt)) === date) {
    const hours = (Date.parse(state.lastFast.endedAt) - Date.parse(state.lastFast.startedAt)) / 3_600_000;
    if (hours >= EXTENDED_FAST_HOURS) return 'refeed';
  }
  return null;
}

/** Cut total working sets by `pct`, spreading the loss so every exercise keeps at least one set. */
export function deloadSets(exercises: Exercise[], pct: number): number[] {
  const out = exercises.map((e) => e.sets);
  let remove = Math.round(out.reduce((a, b) => a + b, 0) * (pct / 100));
  while (remove > 0) {
    const max = Math.max(...out);
    if (max <= 1) break;
    out[out.lastIndexOf(max)] -= 1;
    remove--;
  }
  return out;
}

export interface PlanInput { state: AppState; protocol: Protocol; daily?: Daily[]; today?: string; level?: Level; genetics?: Genetics }

export function dayPlan(date: string, { state, protocol, today = date, level, genetics }: PlanInput): DayPlan {
  const meso = mesoInfo(date, state, protocol);
  const diet = dietPhase(date, state, protocol);
  const slot = slotFor(protocol, meso.fortnightDay);
  const notes: string[] = [];
  let nutrition: Nutrition = slot.nutrition;
  let sessionKey = slot.session;
  let intensity = slot.intensity;

  if (meso.isDeload) {
    if (nutrition !== '16:8' && (!state.profile || state.profile.eating === 'programme')) notes.push('Deload week: gentle 16:8, extended fasts paused.');
    nutrition = '16:8';
    if (intensity === 'H') intensity = 'M';
    if (sessionKey === 'blaze' || sessionKey === 'intervals') { sessionKey = 'zone2'; intensity = 'L'; }
    if (sessionKey === 'padel') notes.push('Deload week: light rally padel only.');
  }
  if (diet.inBreak) {
    nutrition = '16:8';
    notes.push(!state.profile || state.profile.eating === 'programme' ? 'Diet break: 16:8 at estimated maintenance, with clean low-GI carbs free of gluten, casein and egg white.' : 'Diet break: eat at maintenance.');
  }
  // Someone who has not chosen the full programme never gets long fasts or one-meal days.
  const eating = state.profile ? (guard(state.profile).noFasting ? 'open' : state.profile.eating) : 'programme';
  if (eating !== 'programme') nutrition = eating;
  const override = eating === 'programme' ? fastOverride(date, today, state, protocol) : null;
  if (override) nutrition = override;
  if (nutrition === 'fast' && !['rest', 'zone2'].includes(sessionKey)) {
    sessionKey = 'rest';
    intensity = 'L';
    notes.push('36 to 40 h fast: training swapped for rest or an easy Zone 2 walk.');
  }
  if ((nutrition === 'fast' || nutrition === 'refeed') && intensity === 'H') intensity = 'L';

  const report = genetics ? dnaPlan(genetics) : {};
  const dna: Effect[] = [];
  const add = (from: string | undefined, text: string) => { if (from) dna.push({ text, from }); };
  // Forty-eight hours between hard days, whatever an edited calendar says.
  if (report.spacing && intensity === 'H' && slotFor(protocol, mesoInfo(addDays(date, -1), state, protocol).fortnightDay).intensity === 'H') {
    intensity = 'M';
    add(report.spacing, 'Eased today, because yesterday was planned as a hard day.');
  }

  const starter = starterReason(state.profile);
  const reminders = recoveryReminders(protocol.rehab.reminders, state.profile);
  if (starter && intensity === 'H') intensity = 'M';
  let rir: string | null = null;
  if (level === 'red') {
    sessionKey = 'zone2';
    intensity = 'L';
    notes.push('Red readiness: Active Recovery / Zone 2 walk only, then Sleep Rescue (early night, no caffeine, consistent wake time).');
  } else if (level === 'amber') {
    if (sessionKey === 'blaze' || sessionKey === 'intervals') { sessionKey = 'zone2'; notes.push('Amber: HIIT skipped, Zone 2 instead.'); }
    if (sessionKey === 'padel') notes.push('Amber: keep padel to a relaxed hit, or swap for Zone 2.');
    if (intensity === 'H') intensity = 'M';
    rir = '2 to 3';
    notes.push(`Amber: ${starter ? 'take it easier today' : 'cap lifting at RIR 2 to 3'}${reminders.length ? '; add your recovery routine' : ''}.`);
  }

  let session = protocol.sessions[sessionKey] ?? protocol.sessions.rest;
  if (starter) session = starterSession(sessionKey, session);
  if (sessionKey === 'zone2' && level === 'red') session = { ...session, title: 'Active Recovery: Zone 2 walk + Sleep Rescue' };

  // Logged injuries protect the same way as a sore joint, and drop away once marked healed.
  const injured = activeInjuries(state.injuries, date);
  const lower = state.rehabLower || injured.some((i) => injurySide(i) === 'lower');
  const upper = state.rehabUpper || injured.some((i) => injurySide(i) === 'upper');
  const lowerHit = lower && (session.kind === 'conditioning' || session.kind === 'aerobic');
  const upperHit = upper && session.kind === 'conditioning';
  if (!starter && (lowerHit || upperHit)) {
    session = { ...session, title: `${session.title} → swapped`, summary: lowerHit ? protocol.rehab.lowerActivity : protocol.rehab.upperActivity };
    if (intensity === 'H') intensity = 'M';
  }

  const sets = meso.isDeload ? deloadSets(session.exercises, protocol.mesocycle.deloadSetCutPct) : session.exercises.map((e) => e.sets);
  const sore = [...new Set([...soreOf(state), ...injuryJoints(injured)])];
  const exercises = session.exercises.map((e, i): PlannedExercise => {
    const rest = muscleRest(e.name, injured);
    const change = rest ? { caution: rest } : adapt(e, sore);
    // Starter exercises are never swapped for heavier gym alternatives.
    return { ...e, plannedSets: rest ? 0 : sets[i], ...(starter && change.swappedFor ? { caution: 'Go easy, and skip it if it hurts.' } : change) };
  });
  // A stand-in for a sore joint can repeat work already in the session. It is left out rather than listed twice.
  const movement = (name: string) => demoFor(name)?.id ?? name.split(',')[0].trim().toLowerCase();
  const listed = new Set(exercises.filter((e) => !e.swappedFor).map((e) => movement(e.name)));
  const repeated: string[] = [];
  const kept = exercises.filter((e) => {
    if (!e.swappedFor) return true;
    const parts = e.swappedFor.split(',')[0].split(' and ').map(movement);
    const repeat = parts.every((part) => listed.has(part));
    if (repeat) repeated.push(e.name);
    else parts.forEach((part) => listed.add(part));
    return !repeat;
  });
  if (repeated.length) notes.push(`Left out for your sore joints: ${repeated.join(', ')}. The stand-in is already in today’s list.`);
  if (starter) notes.unshift(STARTER_NOTES[starter]);
  if (starter && session.kind === 'lift') notes.push(STARTER_EFFORT);
  if (!starter && session.kind === 'lift') {
    const left = rir ?? (meso.isDeload ? '3 or more' : '1 to 2');
    notes.push(`Working effort: RIR ${left}, so finish each set with ${left} good reps still in you.`);
    if (meso.isDeload) notes.push(`Deload: working sets cut by about ${protocol.mesocycle.deloadSetCutPct}%.`);
  }
  if (lower || upper) notes.push(`Protect mode is on.${reminders.length ? ` Recovery: ${reminders.join('; ')}.` : ''}`);

  const cardio = !starter && session.kind === 'lift' ? CARDIO_MINUTES : undefined;
  const mode: DayMode = nutrition === 'fast' ? 'fast' : nutrition === 'refeed' ? 'refeed' : meso.isDeload ? 'deload' : nutrition === 'omad' ? 'omad' : 'fed';
  const trainingDay = session.kind !== 'rest' && level !== 'red';
  if (trainingDay) {
    if (intensity === 'H') add(report.spacing, 'A hard day, so keep tomorrow easier.');
    add(report.tendons, session.kind === 'lift' && !starter
      ? exercises.some((e) => e.prehab) ? 'Keep the joint-care moves in, even on a short day.' : 'Build up with light warm-up sets to look after your tendons.'
      : 'Warm up calves, knees and shoulders first to look after your tendons.');
    add(report.pain, 'Stop at the first niggle rather than push through it.');
    if (intensity === 'H') add(report.late, 'Slept badly? Train later in the day, not first thing.');
    if (session.kind === 'aerobic') add(report.aerobic, 'You respond well to aerobic work, so this one counts.');
  }

  const protein = nutrition === 'fast' ? null : trainingDay && nutrition !== 'omad' && nutrition !== 'refeed' ? protocol.protein.training : protocol.protein.rest;

  return { date, meso, diet, slot, nutrition, mode, sessionKey, session, intensity, exercises: kept, trainingDay, protein, notes, cardio, dna };
}

export const planRange = (from: string, days: number, input: PlanInput) =>
  Array.from({ length: days }, (_, i) => dayPlan(addDays(from, i), { ...input, level: undefined }));

/** Why a fast starting at `now` would break the rules. Empty means it fits the planned window. */
export function fastStartWarnings(now: Date, { state, protocol, daily = [] }: PlanInput): string[] {
  const today = localDate(now);
  const span = diffDays(localDate(new Date(now.getTime() + protocol.fasting.targetHours * 3_600_000)), today);
  const days = Array.from({ length: span + 1 }, (_, i) => dayPlan(addDays(today, i), { state: { ...state, activeFast: null }, protocol, today }));
  const why: string[] = [];
  if (days[0].meso.isDeload) why.push('This is a deload week: extended fasts are paused.');
  if (days[0].diet.inBreak) why.push('You are on a diet break: extended fasts are paused.');
  if (!days.some((d) => d.slot.nutrition === 'fast')) why.push('This is not your planned fast window.');
  if (days[0].slot.intensity === 'H' || daily.find((d) => d.date === today)?.intensity === 'H') why.push('Today is a High day. Never pair a 36 to 40 h fast with High intensity.');
  if (days.slice(1).some((d) => d.slot.intensity === 'H')) why.push('A High session is planned inside the fast.');
  return why;
}

/** Hard-session spacing and fasting conflicts in the editable 14-day pattern (wraps day 14 → day 1). */
export function scheduleIssues(protocol: Protocol): string[] {
  const issues: string[] = [];
  const slots = Array.from({ length: 14 }, (_, i) => slotFor(protocol, i + 1));
  slots.forEach((s, i) => {
    const next = slots[(i + 1) % 14];
    if (s.intensity === 'H' && next.intensity === 'H') issues.push(`Days ${s.day} and ${next.day} are both High (needs 48 h spacing).`);
    if (s.nutrition === 'fast' && (s.intensity !== 'L' || !['rest', 'zone2'].includes(s.session))) issues.push(`Day ${s.day}: a 36 to 40 h fast must sit on rest or a light Zone 2 walk.`);
    if (s.nutrition === 'fast' && next.intensity === 'H') issues.push(`Day ${next.day}: High intensity straight after a fast day.`);
    if (s.nutrition === 'refeed' && slots[(i + 13) % 14].nutrition !== 'fast') issues.push(`Day ${s.day}: re-feed is not preceded by a fast day.`);
  });
  for (const [label, week] of [['A', slots.slice(0, 7)], ['B', slots.slice(7)]] as const) {
    const high = week.filter((s) => s.intensity === 'H').length;
    if (high > 3) issues.push(`Week ${label} has ${high} High days (maximum 3).`);
    const conditioning = week.filter((s) => protocol.sessions[s.session]?.kind === 'conditioning').length;
    if (conditioning > 2) issues.push(`Week ${label} has ${conditioning} conditioning sessions (maximum 2).`);
    if (label === 'B' && week.some((s) => s.nutrition === 'fast')) issues.push('Week B should have no extended fast.');
  }
  return issues;
}
