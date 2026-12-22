// B06 · build-stamp footer at the bottom of every page (CONTRACT §5.2).
// Text: "<STUDENT_TAG> · <AI_MODE> · <commit 7> · <UTC YYYY-MM-DDTHH:MM:SSZ>" (+ " · vast:<id>" in GPU mode),
// same format as the 403 page rendered by server.mjs. The clock is the server's (/api/build),
// resynced every 30 s and ticking every 1 s.
import { useEffect, useRef, useState } from 'react';

const str = v => (v === null || v === undefined ? '' : String(v));
const utcSeconds = ms => new Date(ms).toISOString().slice(0, 19) + 'Z';

export function stampText(info, utc) {
  if (!info) return '';
  const mode = str(info.mode);
  const parts = [str(info.tag), mode, str(info.commit).slice(0, 7), utc];
  if (mode === 'gpu') parts.push(`vast:${str(info.instance)}`);
  return parts.join(' · ');
}

export default function BuildStamp({ initial = null }) {
  const [info, setInfo] = useState(initial);
  const [utc, setUtc] = useState(initial && initial.utc ? initial.utc.slice(0, 19) + 'Z' : '');
  const offset = useRef(initial && initial.utc ? Date.parse(initial.utc) - Date.now() : 0);

  useEffect(() => {
    let alive = true;
    const sync = async () => {
      try {
        const sent = Date.now();
        const r = await fetch('/api/build', { credentials: 'same-origin', cache: 'no-store' });
        const body = r.ok ? await r.json() : null;
        if (alive && body) {
          offset.current = Date.parse(body.utc) - (sent + Date.now()) / 2;
          setInfo(body);
          setUtc(utcSeconds(Date.now() + offset.current));
        }
      } catch {}
    };
    sync();
    const syncTimer = setInterval(sync, 30000);
    const clock = setInterval(() => setUtc(utcSeconds(Date.now() + offset.current)), 1000);
    return () => { alive = false; clearInterval(syncTimer); clearInterval(clock); };
  }, []);

  return (
    <footer
      className="stamp"
      data-testid="build-stamp"
      data-tag={info ? str(info.tag) : ''}
      data-mode={info ? str(info.mode) : ''}
      data-commit={info ? str(info.commit).slice(0, 7) : ''}
      data-utc={utc}
      data-instance={info ? str(info.instance) : ''}
    >
      {info ? stampText(info, utc) : 'กำลังโหลดข้อมูลรุ่น…'}
    </footer>
  );
}
