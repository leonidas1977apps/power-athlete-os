// Reads recent workouts from Google Health, straight from this device. Pilot: there is no server in between.
import { googleWorkouts, type HealthPoint } from '../engine/googleHealth';
import type { Imported } from '../engine/watch';
import { addDays } from '../engine/dates';

const CLIENT = 'athlete-os:google-client';
const SCOPE = 'https://www.googleapis.com/auth/googlehealth.activity_and_fitness.readonly';
const URL_BASE = 'https://health.googleapis.com/v4/users/me/dataTypes/exercise/dataPoints:reconcile';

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
let token: { value: string; until: number } | null = null;

/** Must be called straight from a tap, or the phone blocks Google's window. */
function signIn(): Promise<string> {
  if (token && token.until > Date.now()) return Promise.resolve(token.value);
  return new Promise((resolve, reject) => {
    const oauth = window.google!.accounts.oauth2;
    oauth.initTokenClient({
      client_id: clientId(),
      scope: SCOPE,
      callback: (r) => {
        if (!r.access_token) return reject(new Error(`Google did not sign you in: ${r.error_description ?? r.error ?? 'unknown reason'}.`));
        if (!oauth.hasGrantedAllScopes(r, SCOPE)) return reject(new Error('Permission to read your exercise was not given.'));
        token = { value: r.access_token, until: Date.now() + ((r.expires_in ?? 3600) - 60) * 1000 };
        resolve(r.access_token);
      },
      error_callback: (e) => reject(new Error(e.type === 'popup_failed_to_open' ? 'Your browser blocked the Google window. Allow pop-ups and try again.' : 'The Google window was closed before finishing.')),
    }).requestAccessToken();
  });
}

export async function syncWorkouts(today: string): Promise<Imported[]> {
  const access = await signIn();
  const points: HealthPoint[] = [];
  let page = '';
  // 25 a page is Google's limit for exercise.
  for (let i = 0; i < 12; i++) {
    const query = new URLSearchParams({ filter: `exercise.interval.civil_start_time >= "${addDays(today, -90)}"`, pageSize: '25', ...(page && { pageToken: page }) });
    const res = await fetch(`${URL_BASE}?${query}`, { headers: { Authorization: `Bearer ${access}` } });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 401) token = null;
      throw new Error(`Google Health said no (${res.status}): ${body.error?.message ?? 'no reason given'}`);
    }
    points.push(...(body.dataPoints ?? []));
    page = body.nextPageToken ?? '';
    if (!page) break;
  }
  return googleWorkouts(points);
}
