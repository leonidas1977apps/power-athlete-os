import { Component, useEffect, useState, type ReactNode } from 'react';
import { DataProvider, useApp } from './data';
import Onboarding from './screens/Onboarding';
import { saveConfig, seedConfig } from './db';
import { exportJson } from './backup';
import { Button } from './components/ui';
import UpdateBanner from './components/UpdateBanner';
import Today from './screens/Today';
import Log from './screens/Log';
import Trends from './screens/Trends';
import Biology from './screens/Biology';
import Settings from './screens/Settings';

const TABS = [
  { id: 'today', label: 'Today', screen: Today, icon: 'M3 11.5 12 4l9 7.5M5.5 10v10h13V10' },
  { id: 'log', label: 'Log', screen: Log, icon: 'M12 5v14M5 12h14' },
  { id: 'trends', label: 'Trends', screen: Trends, icon: 'M4 19V5M4 19h16M7 15l4-5 3 3 5-6' },
  { id: 'biology', label: 'Biology', screen: Biology, icon: 'M7 3c0 8 10 10 10 18M17 3C17 11 7 13 7 21M9 7h6M9 17h6' },
  { id: 'plan', label: 'Plan', screen: Settings, icon: 'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4' },
];

const tabFromHash = () => (location.hash === '#setup' || TABS.some((t) => t.id === location.hash.slice(1)) ? location.hash.slice(1) : 'today');

/** Onboarding comes first, until it has been completed or skipped. */
function Gate({ setup, children }: { setup: boolean; children: ReactNode }) {
  const { state } = useApp();
  if (setup || state.profile === undefined) return <Onboarding onDone={() => { location.hash = '#today'; window.scrollTo(0, 0); }} />;
  return children;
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

export default function App() {
  const [tab, setTab] = useState(tabFromHash);
  useEffect(() => {
    const onHash = () => { setTab(tabFromHash()); window.scrollTo(0, 0); };
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, []);
  const Screen = (TABS.find((t) => t.id === tab) ?? TABS[0]).screen;

  return (
    <>
      <DataProvider fallback={<p className="p-6 text-muted">Loading your local data…</p>}>
        <Gate setup={tab === 'setup'}>
        <main className="mx-auto max-w-xl space-y-3 px-3 pt-[calc(env(safe-area-inset-top)+1rem)] pb-[calc(env(safe-area-inset-bottom)+6rem)]">
          <Recovery key={tab}>
            <Screen />
          </Recovery>
        </main>
          <Nav tab={tab} />
        </Gate>
      </DataProvider>
      <UpdateBanner />
    </>
  );
}

function Nav({ tab }: { tab: string }) {
  return (
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]">
        <ul className="mx-auto flex max-w-xl">
          {TABS.map((t) => (
            <li key={t.id} className="flex-1">
              <a href={`#${t.id}`} aria-current={tab === t.id ? 'page' : undefined} className={`flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-bold ${tab === t.id ? 'text-volt' : 'text-muted'}`}>
                <svg aria-hidden viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={t.icon} /></svg>
                {t.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
  );
}
