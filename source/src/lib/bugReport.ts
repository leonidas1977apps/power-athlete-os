// Puts a bug report together and sends it. Nothing from the person's records is ever attached.
import { REPORT_KEY } from '../content/reportTo';

export const REPORT_LIMIT = 900;
const SUBJECT = 'APEX bug report';

/** What was written, then the few facts about the app and device that help trace a fault. */
export const reportBody = (text: string, details: string) => `${text.trim().slice(0, REPORT_LIMIT)}\n\n${details}`;

export const emailDraft = (body: string) => `mailto:?subject=${encodeURIComponent(SUBJECT)}&body=${encodeURIComponent(body)}`;

/** True once the service has taken it; false when no service is set up, so a draft is needed instead. */
export async function sendReport(body: string, key = REPORT_KEY): Promise<boolean> {
  if (!key) return false;
  let ok = false;
  try {
    const response = await fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ access_key: key, subject: SUBJECT, from_name: 'APEX', message: body }),
    });
    ok = (await response.json()).success === true;
  } catch {
    throw new Error('Not sent: check your connection and try again. Your words are kept.');
  }
  if (!ok) throw new Error('Not sent: the mail service refused it. Your words are kept.');
  return true;
}
