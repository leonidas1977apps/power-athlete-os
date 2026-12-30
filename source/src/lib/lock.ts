// A lock on the front door, held only on this device. It hides the app; it does not encrypt what is stored.
const KEY = 'athlete-os:lock';

interface Lock { user: string; salt: string; hash: string; passkey?: string }

const toText = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b)));
const toBytes = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const random = (n: number) => crypto.getRandomValues(new Uint8Array(n));

export function loadLock(): Lock | null {
  try {
    const l = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return l?.hash && l?.salt ? l : null;
  } catch {
    return null;
  }
}
export const hasLock = () => !!loadLock();
// You stay signed in until you log out, unless this is switched off. Alpha default, until the rules for locking are agreed.
const STAY = 'athlete-os:stay';
const IN = 'athlete-os:signed-in';
export const staysSignedIn = () => localStorage.getItem(STAY) !== '0';
export function setStaySignedIn(on: boolean) {
  if (on) {
    localStorage.setItem(STAY, '1');
    localStorage.setItem(IN, '1');
  } else {
    localStorage.setItem(STAY, '0');
    localStorage.removeItem(IN);
  }
}

// The sitting you are in. It survives a refresh, ends when the app is closed, and lapses after a while away.
const SESSION = 'athlete-os:session';
/** Away this long and the app locks again. */
export const RELOCK_MS = 2 * 60_000;
const inSitting = () => Date.now() - Number(sessionStorage.getItem(SESSION)) < RELOCK_MS;
/** Notes that the app is still in use. A sitting that has already lapsed is not revived. */
export const touchSession = () => { if (inSitting()) sessionStorage.setItem(SESSION, String(Date.now())); };

export const signedIn = () => inSitting() || (staysSignedIn() && localStorage.getItem(IN) === '1');
export function markSignedIn(on: boolean) {
  if (on) sessionStorage.setItem(SESSION, String(Date.now()));
  else sessionStorage.removeItem(SESSION);
  if (on && staysSignedIn()) localStorage.setItem(IN, '1');
  else localStorage.removeItem(IN);
}
export const removeLock = () => { localStorage.removeItem(KEY); markSignedIn(false); localStorage.removeItem(STAY); };
const save = (l: Lock) => localStorage.setItem(KEY, JSON.stringify(l));

/** The password itself is never stored, only a slow salted hash of it. */
async function hashOf(password: string, salt: Uint8Array<ArrayBuffer>): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  return toText(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 210_000 }, key, 256));
}

export async function createLock(user: string, password: string) {
  const salt = random(16);
  save({ user: user.trim(), salt: toText(salt), hash: await hashOf(password, salt) });
  markSignedIn(true);
}

export async function checkLogin(user: string, password: string): Promise<boolean> {
  const l = loadLock();
  return !!l && user.trim().toLowerCase() === l.user.toLowerCase() && (await hashOf(password, toBytes(l.salt))) === l.hash;
}

export const biometricsAvailable = async (): Promise<boolean> => {
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
};

/** Asks the phone to make a passkey for this app, confirmed by face or finger. */
export async function addBiometrics(): Promise<void> {
  const l = loadLock();
  if (!l) return;
  const made = (await navigator.credentials.create({
    publicKey: {
      challenge: random(32),
      rp: { name: 'APEX' },
      user: { id: random(16), name: l.user, displayName: l.user },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' },
      timeout: 60_000,
    },
  })) as PublicKeyCredential | null;
  if (made) save({ ...l, passkey: toText(made.rawId) });
}

export async function unlockWithBiometrics(): Promise<boolean> {
  const id = loadLock()?.passkey;
  if (!id) return false;
  try {
    const got = await navigator.credentials.get({ publicKey: { challenge: random(32), allowCredentials: [{ type: 'public-key', id: toBytes(id) }], userVerification: 'required', timeout: 60_000 } });
    return !!got;
  } catch {
    return false;
  }
}

export const removeBiometrics = () => { const l = loadLock(); if (l) save({ user: l.user, salt: l.salt, hash: l.hash }); };

/** Keeps the username and any passkey. */
export async function changePassword(current: string, next: string): Promise<boolean> {
  const l = loadLock();
  if (!l || !(await checkLogin(l.user, current))) return false;
  const salt = random(16);
  save({ ...l, salt: toText(salt), hash: await hashOf(next, salt) });
  return true;
}
