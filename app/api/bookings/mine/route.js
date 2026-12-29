import { db } from '@/lib/db';
import { json, body, handler, isUuid } from '@/lib/server';
import { nowKST } from '@/lib/time';

// 이 기기에서 신청한 예약의 승인 상태
export const POST = handler(async (req) => {
  const { ids } = await body(req);
  const list = (Array.isArray(ids) ? ids : []).filter(isUuid).slice(0, 50);
  if (!list.length) return json({ bookings: [] });
  const sql = db();
  const rows = await sql`
    select id, equipment, day::text as day, start_hour, end_hour, status, reject_reason
    from public.bookings
    where id in ${sql(list)} and day >= ${nowKST().date}::date and status <> 'cancelled'
    order by day, start_hour`;
  return json({ bookings: rows });
});
