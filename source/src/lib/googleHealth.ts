// Reads recent workouts, sleep, steps, energy and HRV from Google Health, straight from this device. There is no server in between.
import { googleActivity, googleHrv, googleNights, googleWorkouts, type Active, type HealthPoint, type HrvPoint, type Night, type RollPoint, type SleepPoint } from '../engine/googleHealth';
import type { Imported } from '../engine/watch';
import { addDays } from '../engine/dates';

const CLIENT = 'athlete-os:google-client';
const SCOPE = 'https://www.googleapis.com/auth/googlehealth.activity_and_fitness.readonly';
// Asked for alongside exercise, but workouts still sync if it is turned down.
const SLEEP_SCOPE = 'https://www.googleapis.com/auth/googlehealth.sleep.readonly';
// The same for heart rate variability. Steps and energy come with exercise.
const METRIC_SCOPE = 'https://www.googleapis.com/auth/googlehealth.health_metrics_and_measurements.readonly';
const urlFor = (type: string, method: string) => `https://health.googleapis.com/v4/users/me/dataTypes/${type}/dataPoints:${method}`;

interface TokenReply { access_token?: string; expires_in?: number; error?: string; error_description?: string }
interface Google {
  accounts: { oauth2: {
    initTokenClient(o: { client_id: string; scope: string; callback: (r: TokenReply) => void; error_callback: (e: { type?: string }) => void }): { requestAccessToken(o?: { prompt: string }): void };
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
  keep(null);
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

// Google's permission lasts an hour. It is kept on the device for that long, so reopening the app can still sync.
const TOKEN = 'athlete-os:google-token';
interface Token { value: string; until: number; sleep: boolean; metrics: boolean }
const stored = (): Token | null => {
  try {
    const t: Token | null = JSON.parse(localStorage.getItem(TOKEN) ?? 'null');
    return t && t.until > Date.now() ? t : null;
  } catch { return null; }
};
const keep = (t: Token | null) => (t ? localStorage.setItem(TOKEN, JSON.stringify(t)) : localStorage.removeItem(TOKEN));
export const hasToken = () => !!stored();

/** Must be called straight from a tap, or the phone blocks Google's window. */
function signIn(prompt?: string): Promise<Token> {
  const held = stored();
  if (held) return Promise.resolve(held);
  if (!window.google) return Promise.reject(new Error('Google could not be reached. Check your connection.'));
  return new Promise((resolve, reject) => {
    const oauth = window.google!.accounts.oauth2;
    oauth.initTokenClient({
      client_id: clientId(),
      scope: `${SCOPE} ${SLEEP_SCOPE} ${METRIC_SCOPE}`,
      callback: (r) => {
        if (!r.access_token) return reject(new Error(`Google did not sign you in: ${r.error_description ?? r.error ?? 'unknown reason'}.`));
        if (!oauth.hasGrantedAllScopes(r, SCOPE)) return reject(new Error('Permission to read your exercise was not given.'));
        const token: Token = { value: r.access_token, until: Date.now() + ((r.expires_in ?? 3600) - 60) * 1000, sleep: oauth.hasGrantedAllScopes(r, SLEEP_SCOPE), metrics: oauth.hasGrantedAllScopes(r, METRIC_SCOPE) };
        keep(token);
        resolve(token);
      },
      error_callback: (e) => reject(new Error(e.type === 'popup_failed_to_open' ? 'Your browser blocked the Google window. Allow pop-ups and try again.' : 'The Google window was closed before finishing.')),
    }).requestAccessToken(prompt == null ? undefined : { prompt });
  });
}

/** One request, with Google's reason if it is refused. */
async function ask(access: string, url: string, body?: object) {
  const res = await fetch(url, { headers: { Authorization: `Bearer ${access}`, ...(body && { 'Content-Type': 'application/json' }) }, ...(body && { method: 'POST', body: JSON.stringify(body) }) });
  const reply = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) keep(null);
    throw new Error(`Google Health said no (${res.status}): ${reply.error?.message ?? 'no reason given'}`);
  }
  return reply;
}

async function readAll<T>(access: string, type: string, filter: string, size = 25): Promise<T[]> {
  const points: T[] = [];
  let page = '';
  // 25 a page is Google's limit for exercise and sleep.
  for (let i = 0; i < 12; i++) {
    const query = new URLSearchParams({ filter, pageSize: String(size), ...(page && { pageToken: page }) });
    const body = await ask(access, `${urlFor(type, 'reconcile')}?${query}`);
    points.push(...(body.dataPoints ?? []));
    page = body.nextPageToken ?? '';
    if (!page) break;
  }
  return points;
}

const civil = (date: string) => { const [year, month, day] = date.split('-').map(Number); return { date: { year, month, day } }; };

/** Daily totals. Google allows only so many days in one request, fewer for total calories. */
async function readDays(access: string, type: string, since: string, today: string, most: number): Promise<RollPoint[]> {
  const points: RollPoint[] = [];
  // The end of a range is not included, so it has to be tomorrow.
  const end = addDays(today, 1);
  for (let from = since; from < end; from = addDays(from, most)) {
    const to = addDays(from, most) < end ? addDays(from, most) : end;
    const body = await ask(access, urlFor(type, 'dailyRollUp'), { range: { start: civil(from), end: civil(to) }, windowSizeDays: 1, pageSize: most });
    points.push(...(body.rollupDataPoints ?? []));
  }
  return points;
}

export interface Synced { workouts: Imported[]; nights: Night[]; activity: Active[]; hrv: { date: string; hrv: number }[]; /** Why anything was left out. */ problems: string[] }

export async function syncHealth(today: string, prompt?: string): Promise<Synced> {
  const access = await signIn(prompt);
  const since = addDays(today, -90);
  const problems: string[] = [];
  /** One kind failing does not cost the others. */
  const attempt = async <T>(what: string, read: () => Promise<T>, none: T): Promise<T> => {
    try {
      return await read();
    } catch (e) {
      problems.push(`${what} was not read. ${(e as Error).message}`);
      return none;
    }
  };
  const workouts = googleWorkouts(await readAll<HealthPoint>(access.value, 'exercise', `exercise.interval.civil_start_time >= "${since}"`));
  // Google only filters sleep by when it ended.
  const nights = access.sleep ? await attempt('Sleep', async () => googleNights(await readAll<SleepPoint>(access.value, 'sleep', `sleep.interval.civil_end_time >= "${since}"`)), []) : [];
  const steps = await attempt('Steps', () => readDays(access.value, 'steps', since, today, 90), []);
  const total = await attempt('Energy burned', () => readDays(access.value, 'total-calories', since, today, 14), []);
  const active = await attempt('Active energy', () => readDays(access.value, 'active-energy-burned', since, today, 90), []);
  const hrv = access.metrics ? await attempt('HRV', async () => googleHrv(await readAll<HrvPoint>(access.value, 'daily-heart-rate-variability', `daily_heart_rate_variability.date >= "${since}"`, 100)), []) : [];
  const refused = [!access.sleep && 'sleep', !access.metrics && 'health metrics'].filter(Boolean);
  if (refused.length) {
    // Ask afresh next time, so the permission can still be given.
    keep(null);
    problems.push(`Not shared: ${refused.join(' and ')}. Sync again and tick that permission.`);
  }
  return { workouts, nights, activity: googleActivity(steps, total, active), hrv, problems };
}
