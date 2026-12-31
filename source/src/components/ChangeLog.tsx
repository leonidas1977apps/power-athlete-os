import { RELEASES, code, type Release } from '../content/changelog';
import { fmtDate } from '../engine/dates';
import { VERSION_LABEL } from '../lib/version';
import { Button, Collapsible } from './ui';

function Items({ release }: { release: Release }) {
  return (
    <ul className="space-y-2">
      {release.items.map((text, i) => (
        <li key={code(release.build, i)} className="flex gap-2 text-sm">
          <span className="h-fit flex-none rounded-md border border-line bg-raised px-1.5 text-[0.6875rem] leading-5 font-bold text-muted tabular-nums select-all">{code(release.build, i)}</span>
          <span>{text}</span>
        </li>
      ))}
    </ul>
  );
}

/** Every build and what it changed, in your account. */
export default function ChangeLog() {
  return (
    <Collapsible info="changelog" title="Change log" summary={VERSION_LABEL}>
      <p className="text-xs text-muted">Quote the code next to an item when something needs fixing.</p>
      {RELEASES.map((r, n) => (
        <details key={r.build} open={n === 0} className="rounded-2xl border border-line px-3">
          <summary className="min-h-12 cursor-pointer content-center py-2">
            <span className="font-bold">Build {r.build}: {r.title}</span>
            <span className="block text-xs text-muted">{fmtDate(r.date)}</span>
          </summary>
          <div className="pb-3"><Items release={r} /></div>
        </details>
      ))}
    </Collapsible>
  );
}

export type AfterUpdate = 'carry-on' | 'setup' | 'fresh';

/** Shown once after an update: what changed, and whether to go through setup again. Nothing is deleted by any choice. */
export function WhatsNew({ releases, onChoose }: { releases: Release[]; onChoose: (choice: AfterUpdate) => void }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col gap-4 px-5 pt-[calc(env(safe-area-inset-top)+2rem)] pb-[calc(env(safe-area-inset-bottom)+1rem)]">
      <header>
        <p className="text-sm text-muted">{VERSION_LABEL}</p>
        <h1 className="text-2xl font-black">What’s new</h1>
      </header>
      {releases.map((r) => (
        <section key={r.build} className="rounded-3xl border border-line bg-surface p-4">
          <h2 className="mb-2 font-bold">Build {r.build}: {r.title}</h2>
          <Items release={r} />
        </section>
      ))}
      <div className="sticky bottom-0 -mx-5 mt-auto space-y-2 border-t border-line bg-bg px-5 py-3">
        <Button variant="primary" className="w-full" onClick={() => onChoose('carry-on')}>Skip setup and carry on</Button>
        <Button className="w-full" onClick={() => onChoose('setup')}>Run setup again</Button>
        <Button className="w-full" onClick={() => onChoose('fresh')}>Start again from the beginning</Button>
        <p className="text-center text-xs text-muted">Your records are kept whichever you choose.</p>
      </div>
    </main>
  );
}
