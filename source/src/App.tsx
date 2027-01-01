import { LockGate, LockSetup } from './components/Lock';
import { ReminderConsent, ReminderHost } from './components/Reminders';
import Feedback from './components/Feedback';
import { permission } from './lib/reminders';
import { hasLock } from './lib/lock';
import AccountButton from './components/Account';
import Brand from './components/Brand';
import { Component, useEffect, useRef, useState, type ReactNode } from 'react';
import { DataProvider, useApp } from './data';
import { hidesNumbers } from './engine/targets';
import Onboarding from './screens/Onboarding';
import { saveConfig, seedConfig } from './db';
import { exportJson } from './backup';
import { Button } from './components/ui';
import { Sheet } from './components/Info';
import QuickLog from './components/QuickLog';
import Tour from './components/Tour';
import Intro from './screens/Intro';
import EnhancedIntro from './screens/EnhancedIntro';
import ChooseJourney from './screens/ChooseJourney';
import { prefs } from './lib/prefs';
import { WhatsNew, type AfterUpdate } from './components/ChangeLog';
import { unseen } from './content/changelog';
import CoachButton from './components/Coach';
import AutoSync from './components/AutoSync';
import { demoPattern, exitDemo } from './lib/demo';
import PullToRefresh from './components/PullToRefresh';
import TopButton from './components/TopButton';
import UpdateBanner from './components/UpdateBanner';
import Today from './screens/Today';
import Log from './screens/Log';
import Trends from './screens/Trends';
import Biology from './screens/Biology';
import Settings from './screens/Settings';
import BadgesScreen from './screens/Badges';
import { markSeen, useNews } from './components/goals/news';

const TABS = [
  { id: 'today', label: 'Today', screen: Today, icon: 'M3 11.5 12 4l9 7.5M5.5 10v10h13V10' },
  { id: 'log', label: 'Log', screen: Log, icon: 'M12 5v14M5 12h14' },
  { id: 'trends', label: 'Trends', screen: Trends, icon: 'M4 19V5M4 19h16M7 15l4-5 3 3 5-6' },
  { id: 'biology', label: 'Biology', screen: Biology, icon: 'M7 3c0 8 10 10 10 18M17 3C17 11 7 13 7 21M9 7h6M9 17h6' },
  { id: 'badges', label: 'Badges', screen: BadgesScreen, icon: 'M8 4h8v6a4 4 0 0 1-8 0zM8 6H5v1a3 3 0 0 0 3 3M16 6h3v1a3 3 0 0 1-3 3M12 14v4M8.5 20h7' },
];
/** Screens reached from somewhere other than the bar at the bottom. */
const ROUTES = [...TABS, { id: 'account', screen: Settings }];

const tabFromHash = () => {
  // Plan now lives in the account, so old links still land there.
  const hash = location.hash === '#plan' ? 'account' : location.hash.slice(1);
  return ['setup', 'intro', 'start'].includes(hash) || ROUTES.some((t) => t.id === hash) ? hash : 'today';
};

/** A first visit sees the intro, then setup, until setup has been completed or skipped. */
function Gate({ tab, children }: { tab: string; children: ReactNode }) {
  const { state } = useApp();
  const [introDue, setIntroDue] = useState(() => !prefs.introSeen());
  const [touring, setTouring] = useState(false);
  const restarting = useRef(false);
  const [journey, setJourney] = useState(prefs.journey);
  const [lockOffered, setLockOffered] = useState(() => prefs.lockAsked() || hasLock());
  // Not asked where the browser cannot notify at all, such as an iPhone before the app is on the home screen.
  const [remindersOffered, setRemindersOffered] = useState(() => prefs.remindersAsked() || permission() === 'unsupported');
  const first = state.profile === undefined;
  const home = () => { location.hash = '#today'; window.scrollTo(0, 0); };
  const ready = !first && tab === 'today';
  const [seen, setSeen] = useState(prefs.seenVersion);
  const markSeen = () => { prefs.setSeenVersion(__VERSION__); setSeen(__VERSION__); };
  // Someone brand new has nothing to catch up on.
  useEffect(() => { if (first) markSeen(); }, [first]);

  // The whole first run again: intro, setup, lock, reminders and tour. Nothing recorded is touched.
  const startOver = () => {
    restarting.current = true;
    prefs.setTourDue(true);
    setLockOffered(hasLock());
    setRemindersOffered(permission() === 'unsupported');
  };

  const afterUpdate = (choice: AfterUpdate) => {
    markSeen();
    if (choice === 'carry-on') return home();
    location.hash = choice === 'fresh' ? '#start' : '#setup';
    window.scrollTo(0, 0);
  };

  useEffect(() => { if (ready && lockOffered && remindersOffered && prefs.tourDue()) setTouring(true); }, [ready, lockOffered, remindersOffered]);

  if (!first && tab !== 'setup' && tab !== 'intro' && tab !== 'start' && seen !== __VERSION__) {
    const build = (v: string) => Number(v.split('.')[1]);
    return <WhatsNew releases={unseen(build(__VERSION__), seen ? build(seen) : undefined)} onChoose={afterUpdate} />;
  }
  if (tab === 'start' || (first && !journey && tab !== 'setup')) {
    return <ChooseJourney onChoose={(chosen) => {
      prefs.setJourney(chosen);
      setJourney(chosen);
      setIntroDue(true);
      if (!first) startOver();
      location.hash = '#intro';
      window.scrollTo(0, 0);
    }} />;
  }
  if (tab === 'intro' || (first && introDue)) {
    const Welcome = journey === 'enhanced' ? EnhancedIntro : Intro;
    return <Welcome onDone={() => {
      prefs.setIntroSeen();
      setIntroDue(false);
      if (tab !== 'intro') return;
      if (restarting.current) { restarting.current = false; location.hash = '#setup'; } else home();
    }} />;
  }
  if (tab === 'setup' || first) return <Onboarding onDone={home} />;
  if (!lockOffered) return <LockSetup onDone={() => { prefs.setLockAsked(); setLockOffered(true); }} />;
  if (!remindersOffered) return <ReminderConsent onDone={() => { prefs.setRemindersAsked(); setRemindersOffered(true); }} />;
  return (
    <>
      {children}
      <ReminderHost />
      <AutoSync />
      <Feedback />
      {touring && <Tour onDone={() => setTouring(false)} />}
    </>
  );
}

/** If edited settings ever break a screen, offer a way out that keeps the logs. */
class Recovery extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  render() {
    if (!this.state.error) return this.props.children;
    const reset = async () => {
      const seed = seedConfig();
      for (const key of ['athlete', 'genetics', 'foods', 'supplements', 'protocol'] as const) await saveConfig(key, seed[key]);
      location.reload();
    };
    return (
      <div className="space-y-3 p-6">
        <h1 className="text-xl font-black">Something went wrong</h1>
        <p className="text-sm text-muted">{this.state.error.message}</p>
        <Button variant="primary" onClick={() => exportJson()}>Export Full Backup (JSON)</Button>{' '}
        <Button onClick={reset}>Reset settings, keep logs</Button>
      </div>
    );
  }
}

/** A last resort around the whole app, so a failure shows words and a button, not an empty screen. */
class Failsafe extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="mx-auto max-w-sm space-y-3 p-6">
        <h1 className="text-xl font-black">The app could not open</h1>
        <p className="text-sm text-muted">Your records are still on this device.</p>
        <Button variant="primary" onClick={() => location.reload()}>Try again</Button>
      </div>
    );
  }
}

export default function App() {
  const [tab, setTab] = useState(tabFromHash);
  // The account opens over whichever screen you were on, and closing it leaves you there.
  const under = useRef(tab === 'account' ? 'today' : tab);
  const inApp = useRef(false);
  if (tab !== 'account') under.current = tab;
  useEffect(() => {
    const onHash = () => {
      const next = tabFromHash();
      setTab(next);
      if (next === 'account') inApp.current = true;
      else if (next !== under.current) window.scrollTo(0, 0);
    };
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, []);
  const shown = tab === 'account' ? under.current : tab;
  const Screen = (ROUTES.find((t) => t.id === shown) ?? ROUTES[0]).screen;
  const closeAccount = () => {
    if (inApp.current) { inApp.current = false; history.back(); } else location.hash = `#${under.current}`;
  };
  // Tabs fade through once you start moving between them; the first screen is simply there, so the tour can measure it.
  const [firstTab] = useState(tab);
  const moved = useRef(false);
  moved.current ||= shown !== firstTab;

  return (
    <>
      <PullToRefresh />
      <Failsafe><DataProvider fallback={<p className="p-6 text-muted">Loading your local data…</p>}>
        <LockGate><Gate tab={tab}>
        <TopBar tab={tab} />
        <main key={shown} className={`${moved.current ? 'enter-fade ' : ''}mx-auto max-w-xl space-y-4 px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+10rem)]`}>
          <Recovery key={shown}>
            <Screen />
          </Recovery>
        </main>
          {tab === 'account' && (
            <Sheet title="Your account" tall onClose={closeAccount}>
              <div className="space-y-4 text-base"><Recovery><Settings /></Recovery></div>
            </Sheet>
          )}
          <Nav tab={shown} />
          <QuickLog />
          <TopButton key={`top-${shown}`} />
        </Gate></LockGate>
      </DataProvider></Failsafe>
      <UpdateBanner />
    </>
  );
}

/** Always on screen in demo mode or a simulated day, so neither is mistaken for the real thing. */
function DemoStrip() {
  const demo = !!demoPattern();
  const ahead = prefs.dayOffset();
  if (!demo && !ahead) return null;
  return (
    <p className="flex items-center justify-center gap-2 bg-warn/20 px-4 py-1 text-xs font-semibold">
      {demo ? 'Demo: fictitious records' : `Testing: ${ahead} day${ahead === 1 ? '' : 's'} ahead`}
      <button type="button" className="-my-1 min-h-11 px-1 link" onClick={() => (demo ? void exitDemo() : prefs.setDayOffset(0))}>{demo ? 'Leave demo' : 'Back to today'}</button>
    </p>
  );
}

/** Stays put while the page scrolls, so logging is always one tap away. */
function TopBar({ tab }: { tab: string }) {
  const bar = useRef<HTMLDivElement>(null);
  // Pinned rows sit under the bar, which is taller while the demo strip shows.
  useEffect(() => {
    const el = bar.current!;
    const watch = new ResizeObserver(() => document.documentElement.style.setProperty('--header-h', `${el.offsetHeight}px`));
    watch.observe(el);
    return () => { watch.disconnect(); document.documentElement.style.removeProperty('--header-h'); };
  }, []);
  return (
    <div ref={bar} data-topbar className="sticky top-0 z-40 border-b border-line bg-bg pt-[env(safe-area-inset-top)]">
      <div className="@container mx-auto flex h-14 max-w-xl items-center justify-between gap-2 px-4">
        <p className="text-xl"><Brand /></p>
        <span className="flex items-center gap-1.5">
          <CoachButton />
          <AccountButton current={tab === 'account'} />
        </span>
      </div>
      <DemoStrip />
    </div>
  );
}

function Nav({ tab }: { tab: string }) {
  const { earned, fresh, first } = useNews();
  const { state } = useApp();
  const tabs = TABS.filter((t) => t.id !== 'badges' || !hidesNumbers(state.profile));
  // Badges already held when this arrived are not news.
  useEffect(() => { if (first) markSeen(earned); }, [first]);
  return (
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]">
        <ul className="mx-auto flex max-w-xl">
          {tabs.map((t) => (
            <li key={t.id} className="flex-1">
              <a href={`#${t.id}`} data-tour={`tab-${t.id}`} aria-current={tab === t.id ? 'page' : undefined} className={`relative flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-bold ${tab === t.id ? 'text-volt' : 'text-muted'}`}>
                <svg aria-hidden viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={t.icon} /></svg>
                {t.label}
                {t.id === 'badges' && fresh.length > 0 && <span key={fresh.length} className="tick-pop absolute top-1.5 left-1/2 ml-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-volt px-1 text-[0.6875rem] text-on-volt">{fresh.length}<span className="sr-only"> new</span></span>}
              </a>
            </li>
          ))}
        </ul>
      </nav>
  );
}
