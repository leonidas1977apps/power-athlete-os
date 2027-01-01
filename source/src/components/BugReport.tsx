import { useEffect, useRef, useState } from 'react';
import { emailDraft, REPORT_LIMIT, reportBody, sendReport } from '../lib/bugReport';
import { REPORT_KEY } from '../content/reportTo';
import { RELEASES } from '../content/changelog';
import { Button, Collapsible, Modal } from './ui';

const DRAFT = 'athlete-os:bug-draft';
const SPEAK_OK = 'athlete-os:speech-ok';

/** The browser's own speech to text, where it has one. */
const Recognition = () => (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;

function Form() {
  const [text, setText] = useState(() => localStorage.getItem(DRAFT) ?? '');
  const [listening, setListening] = useState(false);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const hearing = useRef<any>(null);

  useEffect(() => { localStorage.setItem(DRAFT, text); }, [text]);
  useEffect(() => () => hearing.current?.abort(), []);

  const listen = () => {
    const ear = new (Recognition())();
    ear.lang = 'en-GB';
    ear.continuous = true;
    ear.interimResults = false;
    ear.onresult = (e: any) => {
      const said = Array.from(e.results).slice(e.resultIndex).map((r: any) => r[0].transcript).join(' ').trim();
      setText((t) => `${t}${t && !/\s$/.test(t) ? ' ' : ''}${said}`.slice(0, REPORT_LIMIT));
    };
    ear.onerror = (e: any) => setMessage(e.error === 'not-allowed' ? 'The microphone is blocked. Allow it for this app in your browser settings, or type instead.' : 'Speech was not picked up. Try again, or type instead.');
    ear.onend = () => setListening(false);
    hearing.current = ear;
    setMessage('');
    ear.start();
    setListening(true);
  };
  const speak = () => {
    if (listening) return hearing.current?.stop();
    if (localStorage.getItem(SPEAK_OK)) listen();
    else setAsking(true);
  };

  const send = async () => {
    hearing.current?.stop();
    setBusy(true);
    setMessage('');
    const body = reportBody(text, `Build ${RELEASES[0].build} · ${innerWidth}×${innerHeight} · ${navigator.userAgent}`);
    try {
      if (await sendReport(body)) {
        setText('');
        setMessage('✓ Sent. Thank you.');
      } else {
        location.href = emailDraft(body);
        setMessage('Your email app should open with the report. Add the address and send it there.');
      }
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <label className="block">
        <span className="mb-1 block text-xs font-semibold text-muted">What happened, and what did you expect?</span>
        <textarea rows={8} maxLength={REPORT_LIMIT} value={text} onChange={(e) => { setText(e.target.value); setMessage(''); }} className="w-full [field-sizing:content] min-h-52" />
      </label>
      <p className="text-right text-xs text-muted tabular-nums">{text.length} / {REPORT_LIMIT}</p>
      {Recognition() && <Button className="w-full border border-line" aria-pressed={listening} onClick={speak}>{listening ? '■ Stop listening' : '🎤 Speak instead'}</Button>}
      {listening && <p role="status" className="text-sm font-semibold text-volt">Listening…</p>}
      <Button variant="primary" className="w-full" disabled={busy || !text.trim()} onClick={send}>{busy ? 'Sending…' : REPORT_KEY ? 'Send report' : 'Send by email'}</Button>
      {message && <p role="status" className="text-sm font-semibold text-warn">{message}</p>}
      <p className="text-xs text-muted">Only your words, the build number, screen size and browser are included. None of your records are attached. It is emailed through a mail service, Web3Forms, so leave out anything you would not want to send.</p>
      {asking && (
        <Modal title="Use your microphone?" actions={<><Button onClick={() => setAsking(false)}>Not now</Button><Button variant="primary" onClick={() => { localStorage.setItem(SPEAK_OK, '1'); setAsking(false); listen(); }}>Use microphone</Button></>}>
          <p>Your browser turns speech into text, and may send the sound to its maker, such as Google or Apple, to do it. The app keeps only the words.</p>
          <p className="text-muted">Your browser will ask for microphone permission next.</p>
        </Modal>
      )}
    </>
  );
}

export default function BugReport() {
  return (
    <Collapsible info="bug" title="Found a bug?" summary="Tell us what went wrong, by typing or speaking">
      <Form />
    </Collapsible>
  );
}
