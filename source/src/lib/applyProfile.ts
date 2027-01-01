// Turns onboarding answers into the settings the rest of the app reads. Logs are never touched.
import { db, patchState } from '../db';
import { buildSchedule, caffeineCutoff, guard, targets } from '../engine/targets';
import { sorePatch, type Joint } from '../engine/joints';
import type { Athlete, Profile, Protocol } from '../types';

export async function applyProfile(p: Profile, { sore, schedule, days }: { sore: Joint[]; schedule: boolean; days?: number[] }) {
  await db.transaction('rw', db.config, async () => {
    const athlete = (await db.config.get('athlete'))!.value as Athlete;
    const protocol = (await db.config.get('protocol'))!.value as Protocol;
    const g = guard(p);
    const target = !g.noDeficit && (p.goal === 'lose' || p.goal === 'muscle') && p.targetKg ? p.targetKg : p.weightKg;
    const next = structuredClone(athlete);
    next.name = p.name?.trim() || next.name;
    // With no weight given, whatever was stored before is left alone.
    if (p.weightKg) {
      next.baselineWeightKg = p.weightKg;
      next.target.weightKg = target;
      next.phaseTargetKg = p.goal === 'lose' ? Math.max(target, Math.round(p.weightKg - 5)) : target;
      // The stall band only makes sense if it lies between where you are and where you are heading.
      if (!(next.gravityWell.lowKg >= target && next.gravityWell.highKg <= p.weightKg)) next.gravityWell = { lowKg: 0, highKg: 0 };
    }
    await db.config.put({ key: 'athlete', value: next });

    const eating = g.noFasting ? 'open' : p.eating;
    await db.config.put({
      key: 'protocol',
      value: {
        ...protocol,
        caffeineCutoff: caffeineCutoff(p.bedtime),
        dietBreak: { ...protocol.dietBreak, maintenanceKcal: g.hideNumbers ? null : targets(p, { maintenance: true }).kcal },
        schedule: schedule ? buildSchedule(p, eating === 'programme' ? '18:6' : eating, days) : protocol.schedule,
      },
    });
    await patchState({ profile: p, ...sorePatch(sore), ...(g.noFasting && { activeFast: null }) });
  });
}
