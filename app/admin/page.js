'use client';
import { useState } from 'react';
import { EQUIPMENT } from '@/lib/config';
import { label, hh } from '@/lib/time';
import Members from './Members';
import Limits from './Limits';

const eqName = (id) => EQUIPMENT.find((e) => e.id === id)?.name || id;

export default function Admin() {
  const [pw, setPw] = useState('');
  const [rows, setRows] = useState(null);
  const [members, setMembers] = useState([]);
  const [limits, setLimits] = useState({ days: [], bans: [] });
  const [tab, setTab] = useState('bookings');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function call(url, data) {
    const r = await fetch(url, {
      method: data ? 'POST' : 'GET', cache: 'no-store',
      headers: { 'Content-Type': 'application/json', 'x-admin-password': encodeURIComponent(pw) },
      body: data && JSON.stringify(data),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || '연결에 실패했습니다.');
    return j;
  }
  // 요청을 보내고 목록을 다시 불러옵니다. 성공하면 true
  async function run(data, url = '/api/admin') {
    setBusy(true); setError('');
    let ok = true;
    const fail = (e) => { ok = false; setError(e.message); };
    try { if (data) await call(url, data); } catch (e) { fail(e); }
    try {
      const b = await call('/api/admin'); // 비밀번호가 틀리면 여기서 한 번만 실패합니다.
      const [m, l] = await Promise.all([call('/api/admin/members'), call('/api/admin/limits')]);
      setRows(b.bookings); setMembers(m.members); setLimits(l);
    } catch (e) { fail(e); }
    setBusy(false);
    return ok;
  }
  function reject(r, word) {
    const reason = prompt(`${r.name} 님의 예약을 ${word}합니다. 신청자에게 보일 사유를 적어 주세요. (선택)`);
    if (reason !== null) run({ id: r.id, action: 'reject', reason });
  }

  if (!rows) return (
    <main className="wrap narrow">
      <h1>관리자</h1>
      <form onSubmit={(e) => { e.preventDefault(); run(); }}>
        <label>비밀번호<input type="password" required value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" /></label>
        {error && <p className="msg bad" role="alert">{error}</p>}
        <button className="main" disabled={busy}>들어가기</button>
      </form>
      <p><a href="/">시간표로 돌아가기</a></p>
    </main>
  );

  const list = (s) => rows.filter((r) => r.status === s);
  const Item = ({ r }) => (
    <li>
      <div>
        <b>{eqName(r.equipment)} · {label(r.day)} {hh(r.start_hour)}~{hh(r.end_hour)}</b>
        <span>{r.name} · {r.lab}</span>
        {r.purpose && <span>{r.purpose}</span>}
        {r.over?.length > 0 && <span className="over">한도 초과: {r.over.join(', ')}</span>}
      </div>
      <div className="acts">
        {r.status === 'pending' && <button type="button" className="main" disabled={busy} onClick={() => run({ id: r.id, action: 'approve' })}>승인</button>}
        <button type="button" className="quiet" disabled={busy} onClick={() => reject(r, r.status === 'pending' ? '반려' : '취소')}>{r.status === 'pending' ? '반려' : '예약 취소'}</button>
      </div>
    </li>
  );
  return (
    <main className="wrap">
      <header className="top"><h1>예약 관리</h1><a href="/">시간표</a></header>
      <div className="seg tabs">
        <button type="button" aria-pressed={tab === 'bookings'} onClick={() => setTab('bookings')}>예약 승인</button>
        <button type="button" aria-pressed={tab === 'members'} onClick={() => setTab('members')}>사용자 명단</button>
        <button type="button" aria-pressed={tab === 'limits'} onClick={() => setTab('limits')}>휴일·제한</button>
      </div>
      {error && <p className="msg bad" role="alert">{error}</p>}
      {tab === 'limits' ? <Limits {...limits} members={members} busy={busy} run={(d) => run(d, '/api/admin/limits')} />
        : tab === 'members' ? <Members members={members} busy={busy} run={(d) => run(d, '/api/admin/members')} /> : <>
      <div className="bar"><h2>승인 대기 {list('pending').length}건</h2><button type="button" className="quiet" disabled={busy} onClick={() => run()}>새로고침</button></div>
      {list('pending').length ? <ul className="admin">{list('pending').map((r) => <Item key={r.id} r={r} />)}</ul> : <p className="muted">승인할 신청이 없습니다.</p>}
      <div className="bar"><h2>확정된 예약 {list('approved').length}건</h2></div>
      {list('approved').length ? <ul className="admin">{list('approved').map((r) => <Item key={r.id} r={r} />)}</ul> : <p className="muted">확정된 예약이 없습니다.</p>}
      </>}
    </main>
  );
}
