import { useEffect, useState } from 'react';
import { useApp } from '../data';
import { db, patchState } from '../db';
import { CATEGORIES, count, strip } from '../engine/clear';
import { Button, Modal } from './ui';

/** Deletes chosen kinds of entry and leaves everything else. */
export default function ClearData() {
  const { daily, scans, state } = useApp();
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const [confirm, setConfirm] = useState(false);
  const [photos, setPhotos] = useState(0);
  const [message, setMessage] = useState('');
  useEffect(() => { if (open) void db.photos.count().then(setPhotos); }, [open, message]);

  const counts = Object.fromEntries(CATEGORIES.map((c) => [c.id, count(c, daily, state, scans.length, photos)]));
  const picked = CATEGORIES.filter((c) => chosen.includes(c.id) && counts[c.id]);
  const remove = async () => {
    setConfirm(false);
    try {
      await db.transaction('rw', db.daily, db.scans, db.photos, db.config, async () => {
        const fields = picked.flatMap((c) => c.daily ?? []);
        if (fields.length) {
          for (const day of await db.daily.toArray()) {
            const next = strip(day, fields);
            if (next) await db.daily.put(next);
            else await db.daily.delete(day.date);
          }
        }
        const patch = Object.assign({}, ...picked.map((c) => c.state ?? {}));
        if (Object.keys(patch).length) await patchState(patch);
        for (const c of picked) if (c.table) await db[c.table].clear();
      });
      setChosen([]);
      setMessage(`✓ Deleted: ${picked.map((c) => c.label).join(', ')}.`);
    } catch (e) {
      setMessage(`▲ Nothing was deleted: ${(e as Error).message}`);
    }
  };

  return (
    <div className="space-y-2 border-t border-line pt-3">
      <Button className="w-full" aria-expanded={open} onClick={() => setOpen(!open)}>Delete some of my entries</Button>
      {open && (
        <>
          <p className="text-xs text-muted">Lab results, DNA, food guide, targets, plans, your profile and settings are always kept.</p>
          <button type="button" className="min-h-11 text-sm font-semibold text-muted" onClick={() => setChosen(chosen.length ? [] : CATEGORIES.filter((c) => counts[c.id] && c.id !== 'scans').map((c) => c.id))}>{chosen.length ? 'Clear the ticks' : 'Tick all except body scans'}</button>
          <ul>
            {CATEGORIES.map((c) => (
              <li key={c.id}>
                <label className={`flex min-h-11 items-center gap-3 text-sm ${counts[c.id] ? '' : 'text-muted'}`}>
                  <input type="checkbox" disabled={!counts[c.id]} checked={chosen.includes(c.id) && !!counts[c.id]} onChange={() => setChosen((x) => (x.includes(c.id) ? x.filter((i) => i !== c.id) : [...x, c.id]))} />
                  <span className="flex-1">{c.label}</span>
                  <span className="text-xs text-muted tabular-nums">{counts[c.id] ? `${counts[c.id]} ${c.daily ? (counts[c.id] === 1 ? 'day' : 'days') : ''}` : 'none'}</span>
                </label>
              </li>
            ))}
          </ul>
          <Button variant="primary" className="w-full" disabled={!picked.length} onClick={() => setConfirm(true)}>Delete ticked ({picked.length})</Button>
        </>
      )}
      <p role="status" className="text-sm">{message}</p>
      {confirm && (
        <Modal title="Delete these entries?" actions={<><Button variant="primary" onClick={() => setConfirm(false)}>Keep them</Button><Button variant="danger" onClick={() => void remove()}>Delete</Button></>}>
          <p>{picked.map((c) => c.label).join(', ')}. This covers every date and cannot be undone.</p>
          <p className="text-muted">To be able to get them back, save a backup first in your account. Photos are not part of backups.</p>
        </Modal>
      )}
    </div>
  );
}
