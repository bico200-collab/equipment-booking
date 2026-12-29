import { db } from '@/lib/db';
import { json, handler, limitRows } from '@/lib/server';
import { isDate, period } from '@/lib/time';

export const dynamic = 'force-dynamic';

// 승인된 예약을 연구실과 장비별로 더합니다. 명단에 있는 연구실은 0시간이어도 보여줍니다.
export const GET = handler(async (req) => {
  const q = new URL(req.url).searchParams;
  const day = q.get('day'), unit = q.get('unit');
  if (!isDate(day) || !['week', 'month'].includes(unit)) return json({ error: '기간이 올바르지 않습니다.' }, 400);
  const { from, to } = period(day, unit);
  const sql = db();
  const labs = new Map();
  const get = (lab) => labs.get(lab) || labs.set(lab, { lab, hours: {} }).get(lab);
  for (const m of await sql`select lab from public.members group by lab order by min(id)`) get(m.lab);
  for (const r of await limitRows(sql, from, to)) {
    if (r.status === 'pending') continue;
    const l = get(r.lab), e = r.equipment;
    l.hours[e] = (l.hours[e] || 0) + r.end_hour - r.start_hour;
  }
  return json({ from, to, labs: [...labs.values()] });
});
