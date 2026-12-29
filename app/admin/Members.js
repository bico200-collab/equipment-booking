'use client';
import { useRef, useState } from 'react';

const EMPTY = { professor: '', lab: '', name: '', note: '' };

// 구글 시트나 엑셀에서 복사한 표: 담당교수, 연구실, 사용자, 비고 순서
function parse(text) {
  return text.split(/\r?\n/).filter((l) => l.trim()).map((l) => {
    const c = l.split('\t').map((v) => v.trim());
    if (c.length > 4 && !c[0]) c.shift();
    return { professor: c[0] || '', lab: c[1] || '', name: c[2] || '', note: c[3] || '' };
  }).filter((m) => m.name !== '사용자' && (m.name || m.lab));
}

export default function Members({ members, busy, run }) {
  const [form, setForm] = useState(EMPTY);
  const [text, setText] = useState('');
  const top = useRef(null);
  const list = parse(text);
  const labs = [...new Set(members.map((m) => m.lab))];
  const profs = [...new Set(members.map((m) => m.professor).filter(Boolean))];
  const field = (k, t, extra) => (
    <label>{t}<input value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} {...extra} /></label>
  );

  return (
    <section ref={top}>
      <div className="bar"><h2>사용자 {members.length}명</h2></div>
      <form className="member" onSubmit={async (e) => { e.preventDefault(); if (await run({ ...form, action: 'save' })) setForm(EMPTY); }}>
        {field('professor', '담당교수', { maxLength: 30, list: 'profs' })}
        {field('lab', '연구실', { maxLength: 40, required: true, list: 'labs' })}
        {field('name', '사용자', { maxLength: 30, required: true })}
        {field('note', '비고', { maxLength: 100, placeholder: '대학원생, 학부생 등' })}
        <button className="main" disabled={busy}>{form.id ? '저장' : '추가'}</button>
        <datalist id="profs">{profs.map((v) => <option key={v} value={v} />)}</datalist>
        <datalist id="labs">{labs.map((v) => <option key={v} value={v} />)}</datalist>
      </form>
      {form.id && <button type="button" className="quiet" onClick={() => setForm(EMPTY)}>수정 그만두기</button>}

      <details className="paste">
        <summary>시트에서 복사해 한 번에 등록</summary>
        <form onSubmit={async (e) => { e.preventDefault(); if (await run({ action: 'import', members: list })) setText(''); }}>
          <label>담당교수, 연구실, 사용자, 비고 네 칸을 복사해 붙여넣으세요.
            <textarea rows={6} value={text} onChange={(e) => setText(e.target.value)} />
          </label>
          <p className="muted">이미 있는 이름은 붙여넣은 내용으로 바뀝니다. 여기에 없는 사용자는 지워지지 않습니다.</p>
          <button className="main" disabled={busy || !list.length}>{list.length}명 등록</button>
        </form>
      </details>

      {members.length > 0 && (
        <div className="card">
          <table className="members">
            <thead><tr><th>담당교수</th><th>연구실</th><th>사용자</th><th>비고</th><th /></tr></thead>
            <tbody>{members.map((m) => (
              <tr key={m.id}>
                <td>{m.professor}</td><td>{m.lab}</td><td><b>{m.name}</b></td><td>{m.note}</td>
                <td>
                  <button type="button" className="quiet" disabled={busy} aria-label={m.name + ' 수정'} onClick={() => { setForm(m); top.current.scrollIntoView(); }}>수정</button>
                  <button type="button" className="quiet" disabled={busy} aria-label={m.name + ' 삭제'}
                    onClick={() => confirm(`${m.name} 님을 명단에서 삭제할까요? 지난 예약과 사용 시간은 남습니다.`) && run({ action: 'delete', id: m.id })}>삭제</button>
                </td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </section>
  );
}
