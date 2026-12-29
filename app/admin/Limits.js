'use client';
import { useState } from 'react';
import { nowKST, addDays, period, label } from '@/lib/time';

// 규정의 기본 기간: 연구실 1개월, 사용자는 해당 주를 포함한 2주
function defaultUntil(kind) {
  const { date } = nowKST();
  if (kind === 'name') return addDays(period(date, 'week').to, 7);
  const d = new Date(date + 'T00:00:00Z'), n = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + 1);
  if (d.getUTCDate() !== n) d.setUTCDate(0);
  return d.toISOString().slice(0, 10);
}

export default function Limits({ days, bans, members, busy, run }) {
  const [day, setDay] = useState({ day: '', reason: '' });
  const [ban, setBan] = useState({ kind: 'name', target: '', until: defaultUntil('name'), reason: '' });
  const targets = [...new Set(members.map((m) => (ban.kind === 'lab' ? m.lab : m.name)))];

  return (
    <>
      <div className="bar"><h2>휴일</h2></div>
      <p className="muted">신정, 삼일절처럼 날짜가 고정된 공휴일은 자동으로 막힙니다. 설날, 추석, 대체공휴일, 장비 점검일 등을 등록하세요. 이미 받은 예약은 ‘예약 승인’에서 따로 취소해야 합니다.</p>
      <form className="inline" onSubmit={async (e) => { e.preventDefault(); if (await run({ ...day, action: 'addDay' })) setDay({ day: '', reason: '' }); }}>
        <label>날짜<input type="date" required value={day.day} onChange={(e) => setDay({ ...day, day: e.target.value })} /></label>
        <label>이름<input maxLength={40} placeholder="설날, 장비 점검 등" value={day.reason} onChange={(e) => setDay({ ...day, reason: e.target.value })} /></label>
        <button className="main" disabled={busy}>휴일 추가</button>
      </form>
      <ul>{days.map((d) => (
        <li key={d.day}><span>{d.day.slice(0, 4)}년 {label(d.day)} {d.reason}</span>
          <button type="button" className="quiet" disabled={busy} onClick={() => run({ action: 'delDay', day: d.day })}>삭제</button></li>
      ))}</ul>

      <div className="bar"><h2>사용 제한</h2></div>
      <p className="muted">규정 기준: 권한 없는 학생의 단독 사용은 연구실 1개월, 출입키 당일 미반납은 사용자 2주(해당 주 포함). 제한이 끝나는 날까지의 예약은 신청할 수 없습니다.</p>
      <form className="inline" onSubmit={async (e) => { e.preventDefault(); if (await run({ ...ban, action: 'addBan' })) setBan({ ...ban, target: '', reason: '' }); }}>
        <label>구분<select value={ban.kind} onChange={(e) => setBan({ ...ban, kind: e.target.value, target: '', until: defaultUntil(e.target.value) })}>
          <option value="name">사용자</option><option value="lab">연구실</option></select></label>
        <label>대상<select required value={ban.target} onChange={(e) => setBan({ ...ban, target: e.target.value })}>
          <option value="">고르세요</option>{targets.map((t) => <option key={t}>{t}</option>)}</select></label>
        <label>제한 마지막 날<input type="date" required value={ban.until} onChange={(e) => setBan({ ...ban, until: e.target.value })} /></label>
        <label>사유<input maxLength={100} placeholder="관리자만 봅니다" value={ban.reason} onChange={(e) => setBan({ ...ban, reason: e.target.value })} /></label>
        <button className="main" disabled={busy}>제한 추가</button>
      </form>
      <ul>{bans.map((b) => (
        <li key={b.id}><span><b>{b.target}</b> · {label(b.until)}까지{b.reason && ` · ${b.reason}`}</span>
          <button type="button" className="quiet" disabled={busy} onClick={() => run({ action: 'delBan', id: b.id })}>해제</button></li>
      ))}</ul>
    </>
  );
}
