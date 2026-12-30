// Reads recent workouts and sleep from Google Health, straight from this device. Pilot: there is no server in between.
import { googleNights, googleWorkouts, type HealthPoint, type Night, type SleepPoint } from '../engine/googleHealth';
import type { Imported } from '../engine/watch';
import { addDays } from '../engine/dates';

const CLIENT = 'athlete-os:google-client';
const SCOPE = 'https://www.googleapis.com/auth/googlehealth.activity_and_fitness.readonly';
// Asked for alongside exercise, but workouts still sync if it is turned down.
const SLEEP_SCOPE = 'https://www.googleapis.com/auth/googlehealth.sleep.readonly';
const urlFor = (type: string) => `https://health.googleapis.com/v4/users/me/dataTypes/${type}/dataPoints:reconcile`;

interface TokenReply { access_token?: string; expires_in?: number; error?: string; error_description?: string }
interface Google {
  accounts: { oauth2: {
    initTokenClient(o: { client_id: string; scope: string; callback: (r: TokenReply) => void; error_callback: (e: { type?: string }) => void }): { requestAccessToken(): void };
    hasGrantedAllScopes(r: TokenReply, scope: string): boolean;
  } };
}
declare global { interface Window { google?: Google } }

export const clientId = () => localStorage.getItem(CLIENT) ?? '';

/** Returns what is wrong with the value, or saves it. */
export function saveClientId(value: string): string | null {
  const id = value.trim();
  if (/^GOCSPX/i.test(id)) return 'That is the client secret. Do not use it here. Paste the client ID instead.';
  if (!/^[\w-]+\.apps\.googleusercontent\.com$/.test(id)) return 'A client ID ends in .apps.googleusercontent.com';
  localStorage.setItem(CLIENT, id);
  token = null;
  return null;
}

let loading: Promise<void> | null = null;
/** Google's sign-in script, fetched only when the sync screen is opened. */
export function loadSignIn(): Promise<void> {
  if (window.google) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.onload = () => resolve();
    s.onerror = () => { loading = null; s.remove(); reject(new Error('Google could not be reached. Check your connection.')); };
    document.head.append(s);
  });
  return loading;
}

// Held in memory only, so it is gone when the app closes.
let token: { value: string; until: number; sleep: boolean } | null = null;

/** Must be called straight from a tap, or the phone blocks Google's window. */
function signIn(): Promise<NonNullable<typeof token>> {
  if (token && token.until > Date.now()) return Promise.resolve(token);
  return new Promise((resolve, reject) => {
    const oauth = window.google!.accounts.oauth2;
    oauth.initTokenClient({
      client_id: clientId(),
      scope: `${SCOPE} ${SLEEP_SCOPE}`,
      callback: (r) => {
        if (!r.access_token) return reject(new Error(`Google did not sign you in: ${r.error_description ?? r.error ?? 'unknown reason'}.`));
        if (!oauth.hasGrantedAllScopes(r, SCOPE)) return reject(new Error('Permission to read your exercise was not given.'));
        token = { value: r.access_token, until: Date.now() + ((r.expires_in ?? 3600) - 60) * 1000, sleep: oauth.hasGrantedAllScopes(r, SLEEP_SCOPE) };
        resolve(token);
      },
      error_callback: (e) => reject(new Error(e.type === 'popup_failed_to_open' ? 'Your browser blocked the Google window. Allow pop-ups and try again.' : 'The Google window was closed before finishing.')),
    }).requestAccessToken();
  });
}

async function readAll<T>(access: string, type: string, filter: string): Promise<T[]> {
  const points: T[] = [];
  let page = '';
  // 25 a page is Google's limit for exercise and sleep.
  for (let i = 0; i < 12; i++) {
    const query = new URLSearchParams({ filter, pageSize: '25', ...(page && { pageToken: page }) });
    const res = await fetch(`${urlFor(type)}?${query}`, { headers: { Authorization: `Bearer ${access}` } });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 401) token = null;
      throw new Error(`Google Health said no (${res.status}): ${body.error?.message ?? 'no reason given'}`);
    }
    points.push(...(body.dataPoints ?? []));
    page = body.nextPageToken ?? '';
    if (!page) break;
  }
  return points;
}

export interface Synced { workouts: Imported[]; nights: Night[]; /** Why sleep was left out, when it was. */ sleepProblem?: string }

export async function syncHealth(today: string): Promise<Synced> {
  const access = await signIn();
  const since = addDays(today, -90);
  const workouts = googleWorkouts(await readAll<HealthPoint>(access.value, 'exercise', `exercise.interval.civil_start_time >= "${since}"`));
  if (!access.sleep) {
    // Ask afresh next time, so the permission can still be given.
    token = null;
    return { workouts, nights: [], sleepProblem: 'Sleep was not shared. Sync again and tick the sleep permission.' };
  }
  try {
    // Google only filters sleep by when it ended.
    return { workouts, nights: googleNights(await readAll<SleepPoint>(access.value, 'sleep', `sleep.interval.civil_end_time >= "${since}"`)) };
  } catch (e) {
    return { workouts, nights: [], sleepProblem: `Sleep was not read. ${(e as Error).message}` };
  }
}
