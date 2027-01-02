import { useEffect, useState, type FormEvent } from 'react';
import { GUIDES, GuideBody } from './art/Guide';
import MePicker, { MeAvatar } from './Me';
import { useApp } from '../data';
import { useMe } from '../lib/me';
import { aiCoach } from '../lib/coach';
import { NewPassword, PasswordInput } from './Password';
import { CreateForm, logOut } from './Lock';
import { Button, Collapsible, Modal, Toggle } from './ui';
import { strongEnough } from '../engine/password';
import { addBiometrics, biometricsAvailable, changePassword, loadLock, removeBiometrics, removeLock, setStaySignedIn, staysSignedIn } from '../lib/lock';
import { eraseAll } from '../lib/eraseAll';
import { prefs } from '../lib/prefs';

function ChangePassword({ onDone }: { onDone: (message: string) => void }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState('');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (await changePassword(current, next)) onDone('Password changed.');
    else setError('Your current password is not right.');
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-3 rounded-2xl border border-line p-3">
      <PasswordInput label="Current password" value={current} onChange={(v) => { setCurrent(v); setError(''); }} autoComplete="current-password" />
      <NewPassword label="New password" password={next} again={again} onPassword={setNext} onAgain={setAgain} />
      {error && <p role="alert" className="font-semibold text-warn">▲ {error}</p>}
      <Button variant="primary" type="submit" disabled={!current || !strongEnough(next) || next !== again}>Save new password</Button>
    </form>
  );
}

/** Two steps, so one slip cannot take everything. */
function Delete({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState(1);
  if (step === 1) {
    return (
      <Modal title="Delete your account?" actions={<><Button variant="primary" onClick={onClose}>Keep my account</Button><Button variant="danger" onClick={() => setStep(2)}>Continue</Button></>}>
        <p>All of your data on this device will be erased:</p>
        <ul className="list-disc pl-5">
          <li>Your login</li>
          <li>Food, water, training, weight, mood and journal records</li>
          <li>Photos, test results, reports, settings and reminders</li>
          <li>Your AI keys and model choices</li>
        </ul>
        <p className="text-muted">Backup files you saved, calendar reminders and any passkey in your device's password manager are outside the app. Delete those yourself.</p>
      </Modal>
    );
  }
  return (
    <Modal title="Are you sure? This cannot be undone" actions={<><Button variant="primary" onClick={onClose}>No, go back</Button><Button variant="danger" onClick={() => void eraseAll()}>Yes, erase everything</Button></>}>
      <p>There is no copy anywhere else. Once erased, your records are gone.</p>
    </Modal>
  );
}

/** The top of the account page: signing in or out, then everything else about you, folded away under Account details. */
export function AccountCard() {
  const [, refresh] = useState(0);
  const [panel, setPanel] = useState<'none' | 'create' | 'password' | 'delete'>('none');
  const [able, setAble] = useState(false);
  const [message, setMessage] = useState('');
  const name = useApp().state.profile?.name;
  useEffect(() => { void biometricsAvailable().then(setAble); }, []);
  const lock = loadLock();
  const picture = !!aiCoach();
  const done = (m: string) => { setMessage(m); setPanel('none'); refresh((n) => n + 1); };
  return (
    <>
      <section aria-label="Login" data-find="login" className="card space-y-3 rounded-3xl border border-line bg-surface p-4 text-sm">
        {lock ? (
          <>
            <p>Signed in as <strong>{lock.user}</strong>.</p>
            <Button variant="primary" className="w-full" onClick={logOut}>Log out</Button>
          </>
        ) : (
          <>
            <p>No login yet, so anyone holding this device can open the app.</p>
            {panel === 'create' ? <CreateForm onCreated={() => done('Login created.')} /> : <Button variant="primary" className="w-full" onClick={() => setPanel('create')}>Set up a login</Button>}
          </>
        )}
        {message && <p role="status" className="font-semibold text-volt">{message}</p>}
      </section>
      <Collapsible info="accountDetails" title="Account details" summary={`${picture ? 'Your picture, sign-in' : 'Sign-in'} and deleting your account`}>
        {picture && (
          <>
            <h3 className="text-sm font-bold">Your picture</h3>
            <MePicker name={name} />
          </>
        )}
        {lock && (
          <div className={`space-y-3 text-sm ${picture ? 'border-t border-line pt-3' : ''}`}>
            <h3 className="font-bold">Sign-in and security</h3>
            <Toggle label="Stay signed in on this device" hint="Off: you sign in each time you open the app, or after two minutes away." checked={staysSignedIn()} onChange={(v) => { setStaySignedIn(v); refresh((n) => n + 1); }} />
            {lock.passkey
              ? <Button className="w-full" onClick={() => { removeBiometrics(); done('Face ID or fingerprint turned off.'); }}>Turn off Face ID or fingerprint</Button>
              : able
                ? <Button className="w-full" onClick={() => void addBiometrics().then(() => done('Face ID or fingerprint turned on.'), () => done('That did not complete.'))}>Turn on Face ID or fingerprint</Button>
                : <p className="text-muted">This device does not offer Face ID or fingerprint to the app.</p>}
            <Button className="w-full" onClick={() => setPanel(panel === 'password' ? 'none' : 'password')} >Change password</Button>
            {panel === 'password' && <ChangePassword onDone={done} />}
            <Button className="w-full" onClick={() => { removeLock(); done('The lock is off. Your records are unchanged.'); }}>Remove login, keep my records</Button>
          </div>
        )}
        <div className={picture || lock ? 'border-t border-line pt-3' : ''}>
          <Button variant="danger" className="w-full" onClick={() => setPanel('delete')}>Delete account and all data</Button>
        </div>
      </Collapsible>
      {panel === 'delete' && <Delete onClose={() => setPanel('none')} />}
    </>
  );
}

/** Top right, opens your account: your own picture in Enhanced, your buddy's face in Classic. */
export default function AccountButton({ current }: { current?: boolean }) {
  const who = prefs.guide();
  const ai = aiCoach();
  const me = useMe();
  const profile = useApp().state.profile;
  const figure = profile?.sex === 'female' || profile?.sex === 'male' ? profile.sex : undefined;
  return (
    <a href="#account" data-tour="account" aria-label="Your account" aria-current={current ? 'page' : undefined} className="avatar h-11 w-11 flex-none overflow-hidden rounded-full border-2 border-volt bg-raised">
      {/* A wider view than the face alone, so there is space around it inside the circle. */}
      {ai ? <MeAvatar me={me} name={profile?.name} figure={figure} /> : (
        <svg viewBox="40 1 40 40" aria-hidden className="h-full w-full" data-guide={GUIDES[who].name}><GuideBody who={who} skin={prefs.skin()} /></svg>
      )}
    </a>
  );
}
