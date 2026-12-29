'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { SITE_TITLE, EQUIPMENT, OPEN_HOUR, CLOSE_HOUR, APPLY_FROM, APPLY_UNTIL, USER_DAY_HOURS, LAB_WEEK_HOURS } from '@/lib/config';
import { nowKST, addDays, weekday, period, label, hh } from '@/lib/time';
import { bookingWeek, fixedHoliday } from '@/lib/rules';

const HOURS = Array.from({ length: CLOSE_HOUR - OPEN_HOUR }, (_, i) => OPEN_HOUR + i);
const STATUS = { pending: '승인 대기', approved: '예약 확정', rejected: '반려' };
const eqName = (id) => EQUIPMENT.find((e) => e.id === id)?.name || id;

const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

async function call(url, data) {
  const r = await fetch(url, data && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || '연결에 실패했습니다. 다시 시도해 주세요.');
  return j;
}

function Dialog({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => { ref.current.showModal(); }, []);
  return (
    <dialog ref={ref} onClose={onClose} aria-label={title}>
      <div className="dialog-head">
        <h2>{title}</h2>
        <button type="button" className="quiet" onClick={() => ref.current.close()}>닫기</button>
      </div>
      {children}
    </dialog>
  );
}

export default function Board() {
  const [now, setNow] = useState(null); // 브라우저에서만 계산
  const [day, setDay] = useState('');
  const [offDays, setOffDays] = useState({});
  const [rows, setRows] = useState(null);
  const [mine, setMine] = useState([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [slot, setSlot] = useState(null);
  const [picked, setPicked] = useState(null);

  const refresh = useCallback(async () => {
    setNow(nowKST());
    try {
      const ids = load('my-bookings', []);
      const [all, my] = await Promise.all([
        call('/api/bookings'),
        ids.length ? call('/api/bookings/mine', { ids }) : { bookings: [] },
      ]);
      setRows(all.bookings); setOffDays(all.closedDays); setMine(my.bookings); setError('');
    } catch (e) { setError(e.message); }
  }, []);

  useEffect(() => {
    const n = nowKST(), w = bookingWeek(n).days;
    setDay(w.includes(n.date) ? n.date : w[0]);
    refresh();
    const t = setInterval(refresh, 60000);
    return () => clearInterval(t);
  }, [refresh]);

  if (!now || !day) return <main className="wrap"><h1>{SITE_TITLE}</h1><p className="muted">시간표를 불러오는 중입니다.</p></main>;

  const today = now.date;
  const { days, closed } = bookingWeek(now);
  const off = (d) => fixedHoliday(d) || offDays[d];
  const at = days.indexOf(day);
  const of = (eq, d = day) => (rows || []).filter((r) => r.equipment === eq && r.day === d);

  return (
    <main className="wrap">
      <header className="top">
        <h1>{SITE_TITLE}</h1>
        <nav><a href="/rules">사용 규정</a><a href="/admin">관리자</a></nav>
      </header>

      <nav className="days" aria-label="날짜 선택">
        {days.map((d) => (
          <button key={d} type="button" aria-pressed={d === day} aria-label={label(d)} onClick={() => setDay(d)}
            className={'day ' + ({ 토: 'sat', 일: 'sun' }[weekday(d)] || '')}>
            <span>{d === today ? '오늘' : weekday(d)}</span>
            <b>{d === days[0] || days[days.indexOf(d) - 1].slice(5, 7) !== d.slice(5, 7) ? `${+d.slice(5, 7)}/${+d.slice(8)}` : +d.slice(8)}</b>
            {off(d) ? <small>휴일</small> : <i className={(rows || []).some((r) => r.day === d) ? 'dot on' : 'dot'} />}
          </button>
        ))}
      </nav>

      <div className="cols"><div>
      <div className="bar">
        <h2>{label(day)}</h2>
        <div>
          <button type="button" className="quiet" disabled={at <= 0} onClick={() => setDay(days[at - 1])}>전날</button>
          <button type="button" className="quiet" disabled={at >= days.length - 1} onClick={() => setDay(days[at + 1])}>다음 날</button>
        </div>
      </div>

      {closed && <p className="msg wait">지금은 신청을 받지 않는 시간입니다. 평일 {APPLY_FROM}~{APPLY_UNTIL}에 신청해 주세요.</p>}
      {off(day) && <p className="msg wait">{off(day)}: 이날은 장비를 사용할 수 없습니다.</p>}
      {error && <p className="msg bad" role="alert">{error}</p>}
      {notice && <p className="msg good" role="status">{notice}</p>}

      <section className="sheet" aria-label={label(day) + ' 시간표'}
        style={{ gridTemplateColumns: `52px repeat(${EQUIPMENT.length}, minmax(0, 1fr))`, gridTemplateRows: `auto repeat(${HOURS.length}, 52px)` }}>
        {EQUIPMENT.map((e, c) => (
          <div key={e.id} className="eq" style={{ gridColumn: c + 2, gridRow: 1 }}><b>{e.name}</b><span>{e.samples ? `${weekday(day)}요일은 ${e.samples[weekday(day)]} 시료만` : e.detail}</span></div>
        ))}
        {HOURS.map((h, i) => <div key={h} className="hour" style={{ gridColumn: 1, gridRow: i + 2 }}>{hh(h)}</div>)}
        {EQUIPMENT.map((e, c) => {
          const list = of(e.id);
          return HOURS.map((h, i) => {
            if (list.some((r) => r.start_hour <= h && h < r.end_hour)) return null;
            const past = day < today || (day === today && h < now.hour) || !!off(day);
            return (
              <button key={e.id + h} type="button" className="slot" disabled={past || closed || !rows}
                aria-label={`${e.name} ${hh(h)} ${past ? '사용할 수 없음' : closed ? '비어 있음, 접수 시간 아님' : '신청'}`}
                style={{ gridColumn: c + 2, gridRow: i + 2 }}
                onClick={() => { setNotice(''); setSlot({ eq: e.id, start: h }); }}>
                {past || closed ? '' : '신청'}
              </button>
            );
          });
        })}
        {EQUIPMENT.map((e, c) => of(e.id).map((r) => (
          <button key={r.id} type="button" className={'block ' + r.status} onClick={() => { setNotice(''); setPicked(r); }}
            style={{ gridColumn: c + 2, gridRow: `${r.start_hour - OPEN_HOUR + 2} / ${r.end_hour - OPEN_HOUR + 2}` }}>
            <b>{r.name}</b>
            <span>{STATUS[r.status]}</span>
            {r.end_hour - r.start_hour > 1 && <span>{hh(r.start_hour)}~{hh(r.end_hour)}</span>}
            {r.end_hour - r.start_hour > 1 && <span>{r.lab}</span>}
          </button>
        )))}
      </section>

      <p className="muted">매주 월요일 {APPLY_FROM}에 그 주 예약이 열립니다. 신청하면 ‘승인 대기’로 표시되고, 관리자가 승인하면 확정됩니다. 대기 중인 시간에는 다른 사람이 신청할 수 없습니다.</p>

      {mine.length > 0 && (
        <section className="mine">
          <h2>이 기기에서 신청한 예약</h2>
          <ul>{mine.map((r) => (
            <li key={r.id}>
              <span>{eqName(r.equipment)} · {label(r.day)} {hh(r.start_hour)}~{hh(r.end_hour)}{r.reject_reason && <em>사유: {r.reject_reason}</em>}</span>
              <span className={'tag ' + r.status}>{STATUS[r.status]}</span>
            </li>
          ))}</ul>
        </section>
      )}

      </div><Usage today={today} version={rows} /></div>

      {slot && <Request slot={slot} day={day} taken={of(slot.eq)} onClose={() => setSlot(null)}
        onDone={(id, over) => { save('my-bookings', [id, ...load('my-bookings', [])].slice(0, 50)); setSlot(null); setNotice(over.length ? `신청했습니다. 사용 한도를 넘어 관리자가 확인한 뒤 결정합니다: ${over.join(', ')}` : '신청했습니다. 관리자가 승인하면 예약이 확정됩니다.'); refresh(); }} />}
      {picked && <Detail row={picked} onClose={() => setPicked(null)}
        onDone={() => { setPicked(null); setNotice('예약을 취소했습니다.'); refresh(); }} />}
    </main>
  );
}

function Request({ slot, day, taken, onClose, onDone }) {
  const saved = load('my-info', {});
  const sample = EQUIPMENT.find((e) => e.id === slot.eq).samples?.[weekday(day)];
  const next = Math.min(CLOSE_HOUR, ...taken.filter((r) => r.start_hour > slot.start).map((r) => r.start_hour));
  const ends = Array.from({ length: next - slot.start }, (_, i) => slot.start + i + 1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(ev) {
    ev.preventDefault();
    const f = Object.fromEntries(new FormData(ev.currentTarget));
    setBusy(true); setError('');
    try {
      const { id, over } = await call('/api/bookings', { ...f, sampleOk: !!f.sampleOk, equipment: slot.eq, day, start: slot.start, end: Number(f.end) });
      save('my-info', { name: f.name });
      onDone(id, over);
    } catch (e) { setError(e.message); setBusy(false); }
  }

  return (
    <Dialog title={`${eqName(slot.eq)} 사용 신청`} onClose={onClose}>
      <form onSubmit={submit}>
        <p className="when">{label(day)} {hh(slot.start)}부터</p>
        <label>종료 시각<select name="end">{ends.map((h) => <option key={h} value={h}>{hh(h)} ({h - slot.start}시간)</option>)}</select></label>
        <p className="muted">장비마다 한 사람이 하루 {USER_DAY_HOURS}시간까지입니다. 넘으면 관리자가 확인합니다.</p>
        <label>이름<input name="name" required maxLength={30} defaultValue={saved.name} placeholder="사용자 명단에 등록된 이름" autoComplete="off" /></label>
        {sample && <label className="check"><input type="checkbox" name="sampleOk" required />{sample} 시료를 측정합니다. ({weekday(day)}요일은 {sample} 시료만 가능)</label>}
        <label>사용 목적 (선택)<textarea name="purpose" rows={2} maxLength={200} placeholder="시료, 측정 조건 등" /></label>
        <label>취소용 비밀번호<input name="pin" required inputMode="numeric" pattern="[0-9]{4}" maxLength={4} title="숫자 4자리" placeholder="숫자 4자리" autoComplete="off" /></label>
        <p className="muted">연구실은 이름으로 자동 입력됩니다. 이름과 연구실은 시간표에 공개되고, 사용 목적은 관리자만 봅니다.</p>
        {error && <p className="msg bad" role="alert">{error}</p>}
        <button className="main" disabled={busy}>{busy ? '신청하는 중' : '신청하기'}</button>
      </form>
    </Dialog>
  );
}

function Detail({ row, onClose, onDone }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(ev) {
    ev.preventDefault();
    const pin = new FormData(ev.currentTarget).get('pin');
    setBusy(true); setError('');
    try { await call('/api/bookings/cancel', { id: row.id, pin }); onDone(); }
    catch (e) { setError(e.message); setBusy(false); }
  }
  return (
    <Dialog title={`${eqName(row.equipment)} 예약`} onClose={onClose}>
      <form onSubmit={submit}>
        <p className="when">{label(row.day)} {hh(row.start_hour)}~{hh(row.end_hour)}</p>
        <p>{row.name} · {row.lab} <span className={'tag ' + row.status}>{STATUS[row.status]}</span></p>
        <label>취소용 비밀번호<input name="pin" required inputMode="numeric" pattern="[0-9]{4}" maxLength={4} title="숫자 4자리" placeholder="신청할 때 정한 숫자 4자리" autoComplete="off" /></label>
        {error && <p className="msg bad" role="alert">{error}</p>}
        <button className="main danger" disabled={busy}>예약 취소하기</button>
      </form>
    </Dialog>
  );
}

function Usage({ today, version }) {
  const [unit, setUnit] = useState('week');
  const [day, setDay] = useState(today);
  const [labs, setLabs] = useState(null);
  const [error, setError] = useState('');
  const { from, to } = period(day, unit);

  useEffect(() => {
    let live = true;
    call(`/api/usage?day=${day}&unit=${unit}`)
      .then((j) => { if (live) { setLabs(j.labs); setError(''); } })
      .catch((e) => { if (live) setError(e.message); });
    return () => { live = false; };
  }, [day, unit, version]);

  const md = (s) => `${+s.slice(5, 7)}/${+s.slice(8)}`;
  const sum = (l) => EQUIPMENT.reduce((n, e) => n + (l.hours[e.id] || 0), 0);
  return (
    <section className="usage">
      <div className="bar">
        <h2>연구실별 사용 시간</h2>
        <div className="seg">{[['week', '주'], ['month', '월']].map(([u, t]) => (
          <button key={u} type="button" aria-pressed={unit === u} onClick={() => { setUnit(u); setDay(today); }}>{t}</button>
        ))}</div>
      </div>
      <div className="card">
        <div className="range">
          <button type="button" className="quiet" aria-label="이전 기간" onClick={() => setDay(addDays(from, -1))}>이전</button>
          <b>{unit === 'month' ? `${from.slice(0, 4)}년 ${+from.slice(5, 7)}월` : `${md(from)} ~ ${md(to)}`}</b>
          <button type="button" className="quiet" aria-label="다음 기간" onClick={() => setDay(addDays(to, 1))}>다음</button>
        </div>
        {error && <p className="msg bad" role="alert">{error}</p>}
        {labs && (labs.length ? (
          <table>
            <thead><tr><th scope="col">연구실</th>{EQUIPMENT.map((e) => <th scope="col" key={e.id}>{e.name}</th>)}<th scope="col">합계</th></tr></thead>
            <tbody>{labs.map((l) => (
              <tr key={l.lab} className={sum(l) ? '' : 'zero'}>
                <th scope="row">{l.lab}</th>
                {EQUIPMENT.map((e) => {
                  const rest = LAB_WEEK_HOURS - (l.hours[e.id] || 0);
                  return (
                    <td key={e.id} className={unit === 'week' && rest < 0 ? 'over' : ''}>
                      {l.hours[e.id] || 0}시간{unit === 'week' && <small>{rest < 0 ? `${-rest} 초과` : `${rest} 남음`}</small>}
                    </td>
                  );
                })}
                <td><b>{sum(l)}시간</b></td>
              </tr>
            ))}</tbody>
          </table>
        ) : <p className="muted">등록된 연구실이 없습니다.</p>)}
      </div>
      <p className="muted">승인된 예약을 더한 시간입니다. 주별 표에서 장비별로 {LAB_WEEK_HOURS}시간을 넘으면 빨간색으로 표시됩니다.</p>
    </section>
  );
}
