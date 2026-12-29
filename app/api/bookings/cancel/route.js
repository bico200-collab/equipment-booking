import { db } from '@/lib/db';
import { json, body, handler, isUuid, checkPin } from '@/lib/server';
import { nowKST } from '@/lib/time';

const MAX_FAILS = 5;

export const POST = handler(async (req) => {
  const { id, pin } = await body(req);
  if (!isUuid(id) || typeof pin !== 'string' || !/^\d{4}$/.test(pin)) return json({ error: '비밀번호 숫자 4자리를 입력해 주세요.' }, 400);
  const sql = db();
  const now = nowKST();
  const [b] = await sql`select day::text as day, start_hour from public.bookings where id = ${id}`;
  if (b && (b.day < now.date || (b.day === now.date && b.start_hour <= now.hour)))
    return json({ error: '이미 시작했거나 지난 예약은 취소할 수 없습니다. 관리자에게 알려 주세요.' }, 409);
  // 확인하기 전에 시도 횟수를 먼저 올려, 동시에 여러 번 찍어 보는 것을 막습니다.
  const [row] = await sql`
    update public.bookings set
      pin_fails = case when locked_until is not null then 1 else pin_fails + 1 end,
      locked_until = case when locked_until is null and pin_fails + 1 >= ${MAX_FAILS}
        then now() + interval '15 minutes' else null end
    where id = ${id} and status in ('pending', 'approved')
      and (locked_until is null or locked_until < now())
    returning pin_hash`;
  if (!row) return json({ error: '이미 취소되었거나, 비밀번호를 여러 번 틀려 15분간 잠긴 예약입니다.' }, 409);
  if (!checkPin(pin, row.pin_hash)) return json({ error: '비밀번호가 맞지 않습니다.' }, 403);
  await sql`update public.bookings set status = 'cancelled', decided_at = now()
    where id = ${id} and status in ('pending', 'approved')`;
  return json({ ok: true });
});
