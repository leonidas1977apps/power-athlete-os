import { describe as group, expect, it } from 'vitest';
import { bestKg, describe, history, lastTime, suggest, workoutTotals, tidy } from './workout';
import { takeWorkouts, tcxWorkouts, type Imported } from './watch';
import { EXERCISES } from '../content/exercises';
import type { Daily } from '../types';

const daily: Daily[] = [{ date: '2026-12-20', workout: [{ id: '1', name: 'Zercher squat', kind: 'strength', rest: 90, sets: [{ reps: 8, kg: 40 }, { reps: 6, kg: 45 }] }] }];

group('workout tracker', () => {
  it('offers your own exercises first', () => {
    expect(suggest('squat', daily, EXERCISES)[0].name).toBe('Zercher squat');
    expect(suggest('', daily, EXERCISES).map((e) => e.name)).toEqual(['Zercher squat']);
    expect(suggest('row mach', [], EXERCISES)[0]).toEqual({ name: 'Rowing machine', kind: 'cardio' });
  });

  it('remembers last time and adds up', () => {
    const last = lastTime('zercher squat', daily, '2026-12-29')!;
    expect(describe(last.entry)).toBe('8 @ 40 kg, 6 @ 45 kg · 90 s rest');
    expect(workoutTotals(last.entry ? [last.entry] : [])).toMatchObject({ sets: 2, volumeKg: 590 });
  });
});

group('watch import', () => {
  const xml = `<HealthData>
 <Workout workoutActivityType="HKWorkoutActivityTypeRunning" duration="30.4" durationUnit="min" startDate="2026-12-01 07:00:00 +0000">
  <WorkoutStatistics type="HKQuantityTypeIdentifierActiveEnergyBurned" sum="1255.2" unit="kJ"/>
  <WorkoutStatistics type="HKQuantityTypeIdentifierDistanceWalkingRunning" sum="3.1" unit="mi"/>
 </Workout>
 <Workout workoutActivityType="HKWorkoutActivityTypeTraditionalStrengthTraining" duration="45" durationUnit="min" totalEnergyBurned="200" totalEnergyBurnedUnit="kcal" startDate="2026-12-02 18:00:00 +0000"/>
</HealthData>`;

  it('reads Apple Health workouts, even split into pieces', () => {
    const found: Imported[] = [];
    let rest = '';
    for (let i = 0; i < xml.length; i += 37) rest = takeWorkouts(rest + xml.slice(i, i + 37), found);
    expect(found.map((f) => f.entry)).toMatchObject([
      { name: 'Running', kind: 'cardio', minutes: 30, distanceKm: 4.99, kcal: 300 },
      { name: 'Strength training', kind: 'strength', minutes: 45, kcal: 200 },
    ]);
  });

  it('adds up the laps of a TCX file', () => {
    const lap = '<Lap StartTime="x"><TotalTimeSeconds>600</TotalTimeSeconds><DistanceMeters>2000</DistanceMeters><Calories>100</Calories><Track><Trackpoint><DistanceMeters>5</DistanceMeters></Trackpoint></Track></Lap>';
    expect(tcxWorkouts(`<Activity Sport="Biking"><Id>2026-12-03T09:00:00Z</Id>${lap}${lap}</Activity>`)[0]).toMatchObject({ date: '2026-12-03', entry: { name: 'Biking', minutes: 20, distanceKm: 4, kcal: 200 } });
  });
});

group('history', () => {
  const days: Daily[] = [...daily, { date: '2026-12-22', workout: [{ id: '2', name: 'Zercher squat', kind: 'strength', sets: [{}, {}] }, { id: '3', name: 'Row', kind: 'strength', sets: [{ reps: 10, kg: 30 }, {}] }] }];
  it('lists every day, newest first, and can find one exercise', () => {
    expect(history(days).map((d) => d.date)).toEqual(['2026-12-22', '2026-12-20']);
    expect(history(days, 'row')).toHaveLength(1);
    expect(bestKg(days, 'zercher squat')).toBe(45);
  });
  it('ignores empty rows', () => {
    expect(lastTime('Zercher squat', days, '2026-12-29')!.date).toBe('2026-12-20');
    expect(workoutTotals(days[1].workout).sets).toBe(1);
  });
});

group('tidy', () => {
  it('drops empty set rows and leaves cardio alone', () => {
    expect(tidy({ id: 'a', name: 'Squat', kind: 'strength', sets: [{ reps: 5, kg: 60 }, {}] }).sets).toEqual([{ reps: 5, kg: 60 }]);
    const run = { id: 'b', name: 'Running', kind: 'cardio' as const, minutes: 30 };
    expect(tidy(run)).toEqual(run);
  });
});
