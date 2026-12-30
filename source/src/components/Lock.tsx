import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { addBiometrics, biometricsAvailable, checkLogin, createLock, hasLock, loadLock, removeBiometrics, removeLock, unlockWithBiometrics } from '../lib/lock';
import { eraseAll } from '../lib/eraseAll';
import Brand from './Brand';
import { Button, Card, Field, Modal } from './ui';

/** Away this long and the app locks again. */
const RELOCK_MS = 2 * 60_000;

const Screen = ({ title, text, children }: { title: string; text: string; children: ReactNode }) => (
  <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-4 px-5 py-8">
    <Brand className="items-center text-4xl" />
    <header className="text-center"><h1 className="text-2xl font-black">{title}</h1><p className="mt-1 text-sm text-muted">{text}</p></header>
    {children}
  </main>
);

function Biometrics({ onDone }: { onDone: () => void }) {
  const [error, setError] = useState('');
  const add = async () => {
    try {
      await addBiometrics();
      onDone();
    } catch {
      setError('That did not complete. You can turn it on later under Plan.');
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

function CreateForm({ onCreated }: { onCreated: () => void }) {
  const [user, setUser] = useState('');
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState('');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user.trim()) return setError('Choose a username.');
    if (password.length < 6) return setError('Use at least 6 characters for the password.');
    if (password !== again) return setError('The two passwords do not match.');
    await createLock(user, password);
    onCreated();
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <Field label="Username"><input autoComplete="username" autoCapitalize="none" value={user} onChange={(e) => setUser(e.target.value)} /></Field>
      <Field label="Password"><input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
      <Field label="Password again"><input type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} /></Field>
      {error && <p role="alert" className="text-sm font-semibold text-warn">▲ {error}</p>}
      <Button variant="primary" type="submit">Create login</Button>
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
    <Screen title="Lock your app" text="A login kept only on this phone. No account, and nothing is sent anywhere.">
      <CreateForm onCreated={() => setMade(true)} />
      <Button onClick={onDone}>Not now</Button>
    </Screen>
  );
}

function LockScreen({ onOpen }: { onOpen: () => void }) {
  const [user, setUser] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);
  const passkey = !!loadLock()?.passkey;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const ok = await checkLogin(user, password);
    setBusy(false);
    if (ok) onOpen();
    else setError('That username and password do not match.');
  };
  return (
    <Screen title="Welcome back" text="Sign in to open your records.">
      {passkey && <Button variant="primary" onClick={() => void unlockWithBiometrics().then((ok) => (ok ? onOpen() : setError('Not recognised. Use your password.')))}>Unlock with Face ID or fingerprint</Button>}
      <form onSubmit={submit} className="flex flex-col gap-3">
        <Field label="Username"><input autoComplete="username" autoCapitalize="none" value={user} onChange={(e) => setUser(e.target.value)} /></Field>
        <Field label="Password"><input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        {error && <p role="alert" className="text-sm font-semibold text-warn">▲ {error}</p>}
        <Button variant={passkey ? 'ghost' : 'primary'} type="submit" disabled={busy || !user || !password}>Sign in</Button>
      </form>
      <button type="button" className="min-h-11 text-sm underline" onClick={() => setForgot(true)}>Forgotten your login?</button>
      {forgot && (
        <Modal title="There is no way to recover it" actions={<><Button variant="primary" onClick={() => setForgot(false)}>Go back</Button><Button variant="danger" onClick={() => void eraseAll()}>Erase everything</Button></>}>
          <p>Your login exists only on this phone. To get back in without it, all records on this device must be erased. This cannot be undone.</p>
          <p className="text-muted">If you have a backup file, you can restore it afterwards.</p>
        </Modal>
      )}
    </Screen>
  );
}

/** Nothing inside is drawn until the lock is open. */
export function LockGate({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(() => !hasLock());
  useEffect(() => {
    let left = 0;
    const watch = () => {
      if (document.hidden) left = Date.now();
      else if (left && hasLock() && Date.now() - left > RELOCK_MS) setOpen(false);
    };
    document.addEventListener('visibilitychange', watch);
    return () => document.removeEventListener('visibilitychange', watch);
  }, []);
  return open ? <>{children}</> : <LockScreen onOpen={() => setOpen(true)} />;
}

export function LockSettings() {
  const [, refresh] = useState(0);
  const [adding, setAdding] = useState(false);
  const [able, setAble] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { void biometricsAvailable().then(setAble); }, []);
  const lock = loadLock();
  const again = () => { setAdding(false); refresh((n) => n + 1); };
  return (
    <Card title="App lock" info="lock">
      {lock ? (
        <div className="space-y-2 text-sm">
          <p className="font-semibold text-volt">✓ Locked with the login "{lock.user}"</p>
          {able && (lock.passkey
            ? <Button className="w-full" onClick={() => { removeBiometrics(); again(); }}>Turn off Face ID or fingerprint</Button>
            : <Button className="w-full" variant="primary" onClick={() => void addBiometrics().then(again, () => setError('That did not complete.'))}>Turn on Face ID or fingerprint</Button>)}
          <Button className="w-full" onClick={() => { removeLock(); again(); }}>Remove the lock</Button>
          {error && <p role="alert" className="text-warn">▲ {error}</p>}
        </div>
      ) : adding ? <CreateForm onCreated={again} /> : <Button variant="primary" className="w-full" onClick={() => setAdding(true)}>Set up a login</Button>}
    </Card>
  );
}
