import { db } from '@/lib/db';
import { json, body, handler, isUuid, requireAdmin, limitRows } from '@/lib/server';
import { nowKST, addDays, period } from '@/lib/time';
import { overLimits } from '@/lib/rules';

export const dynamic = 'force-dynamic';

export const GET = handler(async (req) => {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const today = nowKST().date;
  const { from } = period(today, 'week');
  const rows = await limitRows(db(), from, addDays(today, 60));
  return json({
    bookings: rows.filter((r) => r.day >= today)
      .map((r) => ({ ...r, over: r.status === 'pending' ? overLimits(r, rows) : [] })),
  });
});

export const POST = handler(async (req) => {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const { id, action, reason } = await body(req);
  if (!isUuid(id) || !['approve', 'reject'].includes(action)) return json({ error: '잘못된 요청입니다.' }, 400);
  const note = typeof reason === 'string' ? reason.trim().slice(0, 200) : '';
  const sql = db();
  const rows = action === 'approve'
    ? await sql`update public.bookings set status = 'approved', decided_at = now()
        where id = ${id} and status = 'pending' returning id`
    : await sql`update public.bookings set status = 'rejected', reject_reason = ${note}, decided_at = now()
        where id = ${id} and status in ('pending', 'approved') returning id`;
  return rows.length ? json({ ok: true }) : json({ error: '이미 처리되었거나 신청자가 취소한 예약입니다.' }, 409);
});
