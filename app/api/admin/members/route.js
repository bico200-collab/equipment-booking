import { db } from '@/lib/db';
import { json, body, handler, requireAdmin } from '@/lib/server';

export const dynamic = 'force-dynamic';

function clean(m) {
  const t = (v) => (typeof v === 'string' ? v.trim() : '');
  const r = { professor: t(m?.professor), lab: t(m?.lab), name: t(m?.name), note: t(m?.note) };
  if (!r.name || r.name.length > 30) return { error: '사용자 이름을 30자 이내로 적어 주세요.' };
  if (!r.lab || r.lab.length > 40) return { error: `${r.name}: 연구실을 40자 이내로 적어 주세요.` };
  if (r.professor.length > 30 || r.note.length > 100) return { error: `${r.name}: 담당교수는 30자, 비고는 100자까지 적을 수 있습니다.` };
  return r;
}

export const GET = handler(async (req) => {
  const denied = requireAdmin(req);
  if (denied) return denied;
  return json({ members: await db()`select id::int as id, professor, lab, name, note from public.members order by id` });
});

export const POST = handler(async (req) => {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const b = await body(req);
  const sql = db();

  if (b.action === 'delete') {
    if (!Number.isInteger(b.id)) return json({ error: '잘못된 요청입니다.' }, 400);
    await sql`delete from public.members where id = ${b.id}`;
    return json({ ok: true });
  }
  if (b.action === 'import') {
    const list = (Array.isArray(b.members) ? b.members : []).map(clean);
    if (!list.length || list.length > 500) return json({ error: '한 번에 1~500명까지 등록할 수 있습니다.' }, 400);
    const wrong = list.find((m) => m.error);
    if (wrong) return json({ error: wrong.error }, 400);
    const names = list.map((m) => m.name);
    const twice = names.find((n, i) => names.indexOf(n) !== i);
    if (twice) return json({ error: `'${twice}' 이름이 두 번 있습니다. '${twice}(연구실)'처럼 구분해 주세요.` }, 400);
    await sql`insert into public.members ${sql(list, 'professor', 'lab', 'name', 'note')}
      on conflict (name) do update set professor = excluded.professor, lab = excluded.lab, note = excluded.note`;
    return json({ count: list.length });
  }
  if (b.action !== 'save') return json({ error: '잘못된 요청입니다.' }, 400);
  const m = clean(b);
  if (m.error) return json({ error: m.error }, 400);
  try {
    if (Number.isInteger(b.id)) {
      const rows = await sql`update public.members set ${sql(m, 'professor', 'lab', 'name', 'note')} where id = ${b.id} returning id`;
      if (!rows.length) return json({ error: '이미 삭제된 사용자입니다.' }, 409);
    } else await sql`insert into public.members ${sql(m, 'professor', 'lab', 'name', 'note')}`;
    return json({ ok: true });
  } catch (e) {
    if (e.code === '23505') return json({ error: '같은 이름이 이미 있습니다. ‘이름(연구실)’처럼 구분해 주세요.' }, 409);
    throw e;
  }
});
