import { db } from '@/lib/db';
import { json, body, handler, requireAdmin } from '@/lib/server';
import { nowKST, isDate } from '@/lib/time';

export const dynamic = 'force-dynamic';

export const GET = handler(async (req) => {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const sql = db(), { date } = nowKST();
  return json({
    days: await sql`select day::text as day, reason from public.closed_days where day >= ${date}::date order by day`,
    bans: await sql`select id::int as id, kind, target, until::text as until, reason from public.bans where until >= ${date}::date order by until`,
  });
});

export const POST = handler(async (req) => {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const b = await body(req);
  const reason = typeof b.reason === 'string' ? b.reason.trim() : '';
  const target = typeof b.target === 'string' ? b.target.trim() : '';
  const sql = db();
  if (b.action === 'addDay') {
    if (!isDate(b.day) || reason.length > 40) return json({ error: '날짜와 40자 이내의 이름을 적어 주세요.' }, 400);
    await sql`insert into public.closed_days (day, reason) values (${b.day}::date, ${reason})
      on conflict (day) do update set reason = excluded.reason`;
  } else if (b.action === 'delDay' && isDate(b.day)) {
    await sql`delete from public.closed_days where day = ${b.day}::date`;
  } else if (b.action === 'addBan') {
    if (!['lab', 'name'].includes(b.kind) || !target || target.length > 40 || !isDate(b.until) || reason.length > 100)
      return json({ error: '대상과 제한이 끝나는 날짜를 골라 주세요.' }, 400);
    await sql`insert into public.bans (kind, target, until, reason) values (${b.kind}, ${target}, ${b.until}::date, ${reason})`;
  } else if (b.action === 'delBan' && Number.isInteger(b.id)) {
    await sql`delete from public.bans where id = ${b.id}`;
  } else return json({ error: '잘못된 요청입니다.' }, 400);
  return json({ ok: true });
});
