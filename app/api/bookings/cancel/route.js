import { db } from '@/lib/db';
import { json, body, handler, isUuid } from '@/lib/server';
import { nowKST } from '@/lib/time';

// 예약자 이름을 확인하고 취소합니다.
export const POST = handler(async (req) => {
  const { id, name } = await body(req);
  if (!isUuid(id) || typeof name !== 'string') return json({ error: '예약자 이름을 적어 주세요.' }, 400);
  const sql = db();
  const now = nowKST();
  const [b] = await sql`select name, day::text as day, start_hour from public.bookings
    where id = ${id} and status in ('pending', 'approved')`;
  if (!b) return json({ error: '이미 취소되었거나 없는 예약입니다.' }, 409);
  if (b.name !== name.trim()) return json({ error: '예약자 이름과 다릅니다.' }, 403);
  if (b.day < now.date || (b.day === now.date && b.start_hour <= now.hour))
    return json({ error: '이미 시작했거나 지난 예약은 취소할 수 없습니다. 관리자에게 알려 주세요.' }, 409);
  await sql`update public.bookings set status = 'cancelled', decided_at = now()
    where id = ${id} and status in ('pending', 'approved')`;
  return json({ ok: true });
});
