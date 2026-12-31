import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { NewPassword, PasswordInput } from './Password';
import { strongEnough } from '../engine/password';
import { addBiometrics, biometricsAvailable, checkLogin, createLock, hasLock, loadLock, markSignedIn, signedIn, touchSession, unlockWithBiometrics } from '../lib/lock';
import { forceUpdate } from '../lib/update';
import { eraseAll } from '../lib/eraseAll';
import Brand from './Brand';
import { useApp } from '../data';
import { autoSync, syncDue } from '../lib/autoSync';
import { loadSignIn } from '../lib/googleHealth';
import { VERSION_LABEL } from '../lib/version';
import { Button, Field, Modal } from './ui';

export function logOut() {
  markSignedIn(false);
  dispatchEvent(new Event('athlete-os:logout'));
}

// Temporary, while the app is in alpha. Remove this and the `note` it is passed to when that ends.
const ALPHA_NOTE = 'This app is in alpha development and is constantly being updated and improved. Pull the screen down to refresh and get the latest update. All data stays stored on your device, so nothing will be lost.';

const Screen = ({ title, text, note, children }: { title: string; text: string; note?: string; children: ReactNode }) => (
  <div className="flex min-h-dvh flex-col">
  {note && <p className="mx-auto mt-[calc(env(safe-area-inset-top)+0.75rem)] w-[calc(100%-2.5rem)] max-w-sm rounded-xl border border-line bg-surface p-3 text-center text-xs text-muted">{note}</p>}
  <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-4 px-5 py-8">
    <Brand className="items-center text-4xl" />
    <header className="text-center"><h1 className="text-2xl font-black">{title}</h1><p className="mt-1 text-sm text-muted">{text}</p></header>
    {children}
  </main>
  <p className="pb-[calc(env(safe-area-inset-bottom)+0.75rem)] text-center text-xs text-muted">{VERSION_LABEL}</p>
  </div>
);

function Biometrics({ onDone }: { onDone: () => void }) {
  const [error, setError] = useState('');
  const add = async () => {
    try {
      await addBiometrics();
      onDone();
    } catch {
      setError('That did not complete. You can turn it on later in your account.');
    }
  };
  return (
    <>
      <Button variant="primary" onClick={add}>Use Face ID or fingerprint</Button>
      <Button onClick={onDone}>Password only</Button>
      {error && <p role="alert" className="text-sm text-warn">▲ {error}</p>}
    </>
  );
}

export function CreateForm({ onCreated }: { onCreated: () => void }) {
  const [user, setUser] = useState('');
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState('');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user.trim()) return setError('Choose a username.');
    if (!strongEnough(password)) return setError('The password does not meet every rule yet.');
    if (password !== again) return setError('The two passwords do not match.');
    await createLock(user, password);
    onCreated();
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <Field label="Username"><input autoComplete="username" autoCapitalize="none" value={user} onChange={(e) => setUser(e.target.value)} /></Field>
      <NewPassword password={password} again={again} onPassword={(v) => { setPassword(v); setError(''); }} onAgain={(v) => { setAgain(v); setError(''); }} />
      {error && <p role="alert" className="text-sm font-semibold text-warn">▲ {error}</p>}
      <Button variant="primary" type="submit" disabled={!user.trim() || !strongEnough(password) || password !== again}>Create login</Button>
    </form>
  );
}

/** Offered once, after setup. */
export function LockSetup({ onDone }: { onDone: () => void }) {
  const [made, setMade] = useState(false);
  const [able, setAble] = useState(false);
  useEffect(() => { void biometricsAvailable().then(setAble); }, []);
  useEffect(() => { if (made && !able) onDone(); }, [made, able, onDone]);
  if (made) return <Screen title="Quicker next time?" text="Unlock with your face or finger instead of typing."><Biometrics onDone={onDone} /></Screen>;
  return (
    <Screen title="Lock your app" text="A login kept only on this device. No account, and nothing is sent anywhere.">
      <CreateForm onCreated={() => setMade(true)} />
      <Button onClick={onDone}>Not now</Button>
    </Screen>
  );
}

function LockScreen({ onOpen: opened }: { onOpen: () => void }) {
  const { today } = useApp();
  // Fetched ahead, so Google can be asked the moment sign-in succeeds.
  useEffect(() => { if (syncDue()) void loadSignIn().catch(() => {}); }, []);
  const onOpen = () => { opened(); void autoSync(today, true); };
  const [user, setUser] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);
  const passkey = !!loadLock()?.passkey;
  const typed = useRef(false);
  typed.current = !!(user || password);
  useEffect(() => { void forceUpdate(() => !typed.current).catch(() => {}); }, []);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const ok = await checkLogin(user, password);
    setBusy(false);
    if (ok) onOpen();
    else setError('That username and password do not match.');
  };
  return (
    <Screen title="Welcome back" text="Sign in to open your records." note={ALPHA_NOTE}>
      {passkey && <Button variant="primary" onClick={() => void unlockWithBiometrics().then((ok) => (ok ? onOpen() : setError('Not recognised. Use your password.')))}>Unlock with Face ID or fingerprint</Button>}
      <form onSubmit={submit} className="flex flex-col gap-3">
        <Field label="Username"><input autoComplete="username" autoCapitalize="none" value={user} onChange={(e) => setUser(e.target.value)} /></Field>
        <PasswordInput label="Password" value={password} onChange={setPassword} autoComplete="current-password" />
        {error && <p role="alert" className="text-sm font-semibold text-warn">▲ {error}</p>}
        <Button variant={passkey ? 'ghost' : 'primary'} type="submit" disabled={busy || !user || !password}>Sign in</Button>
      </form>
      <button type="button" className="min-h-11 text-sm underline" onClick={() => setForgot(true)}>Forgotten your login?</button>
      {forgot && (
        <Modal title="There is no way to recover it" actions={<><Button variant="primary" onClick={() => setForgot(false)}>Go back</Button><Button variant="danger" onClick={() => void eraseAll()}>Erase everything</Button></>}>
          <p>Your login exists only on this device. To get back in without it, all records on this device must be erased. This cannot be undone.</p>
          <p className="text-muted">If you have a backup file, you can restore it afterwards.</p>
        </Modal>
      )}
    </Screen>
  );
}

/** Nothing inside is drawn until the lock is open. */
export function LockGate({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(() => !hasLock() || signedIn());
  useEffect(() => {
    const out = () => setOpen(!hasLock());
    addEventListener('athlete-os:logout', out);
    return () => removeEventListener('athlete-os:logout', out);
  }, []);
  useEffect(() => {
    if (!open) return;
    // Carries a sitting that was already open over to "stay signed in".
    if (hasLock() && signedIn()) markSignedIn(true);
    const watch = () => {
      if (document.hidden) touchSession();
      else if (hasLock() && !signedIn()) { markSignedIn(false); setOpen(false); }
    };
    const beat = setInterval(() => { if (!document.hidden) touchSession(); }, 15_000);
    document.addEventListener('visibilitychange', watch);
    return () => { clearInterval(beat); document.removeEventListener('visibilitychange', watch); };
  }, [open]);
  return open ? <>{children}</> : <LockScreen onOpen={() => { markSignedIn(true); setOpen(true); }} />;
}
