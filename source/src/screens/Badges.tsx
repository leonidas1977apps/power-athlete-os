// Everything earned and everything under way, in one place.
import { useEffect, useState } from 'react';
import { useApp } from '../data';
import Badges from '../components/goals/Badges';
import HabitsSheet from '../components/goals/Habits';
import Journey from '../components/goals/Journey';
import { markSeen, useNews } from '../components/goals/news';
import { useGoals } from '../components/goals/useGoals';
import { useStreakData } from '../components/Streak';
import { Button } from '../components/ui';
import { currentStreak, scoreDay, weekOf } from '../engine/streaks';
import { hidesNumbers } from '../engine/targets';
import { attendance } from '../engine/week';

export default function BadgesScreen() {
  const { daily, today, state } = useApp();
  // There are no streaks or badges after an eating disorder history, so an old link goes to Today.
  const off = hidesNumbers(state.profile);
  useEffect(() => { if (off) location.hash = '#today'; }, [off]);
  const data = useStreakData();
  const { earned, fresh } = useNews();
  const { shown } = useGoals();
  const [history, setHistory] = useState(false);
  // Held for this visit, so what is new stays marked after it has been counted as seen.
  const [news, setNews] = useState<string[]>([]);
  useEffect(() => {
    if (fresh.length) setNews((n) => [...new Set([...n, ...fresh])]);
    markSeen(earned);
  }, [earned.join()]);
  const week = weekOf(today).filter((d) => d <= today);
  const tiles = [
    ['Day streak', currentStreak(data)],
    ['Days active this week', week.filter((d) => scoreDay(d, data).medal).length],
    ['Sessions this week', daily.filter((d) => week.includes(d.date)).reduce((n, d) => n + attendance(d), 0)],
    ['Badges earned', earned.length],
  ] as const;
  const names = news.flatMap((k) => { const [key, goal] = k.split(':'); const t = shown.find((c) => c.key === key)?.tiers.find((x) => x.goal === Number(goal)); return t ? [t.label] : []; });
  if (off) return null;
  return (
    <>
      <header>
        <h1 className="text-2xl font-black">Badges</h1>
        <p className="text-sm text-muted">Your progress and everything you have earned.</p>
      </header>
      {names.length > 0 && <p role="status" className="art-pop rounded-2xl border border-volt bg-volt/10 p-3 text-sm font-bold">New since your last visit: {names.slice(0, 3).join(', ')}{names.length > 3 ? ` and ${names.length - 3} more` : ''}.</p>}
      <dl className="grid grid-cols-2 gap-3">
        {tiles.map(([label, n]) => <div key={label} className="card flex flex-col-reverse rounded-3xl border border-line bg-surface p-3"><dt className="text-xs text-muted">{label}</dt><dd className="text-3xl font-black tabular-nums">{n}</dd></div>)}
      </dl>
      <Button className="w-full" onClick={() => setHistory(true)}>Habit history</Button>
      <Journey />
      <Badges news={news} />
      {history && <HabitsSheet onClose={() => setHistory(false)} />}
    </>
  );
}
