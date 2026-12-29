import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';

export const json = (body, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

// 한도 계산에 필요한 예약: 승인, 대기
export const limitRows = (sql, from, to) => sql`
  select id, seq::int as seq, equipment, day::text as day, start_hour, end_hour, name, lab, purpose, status
  from public.bookings
  where day between ${from}::date and ${to}::date and status in ('pending', 'approved')
  order by day, start_hour`;

export const isUuid = (s) =>
  typeof s === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s);

export async function body(req) {
  try { const b = await req.json(); return b && typeof b === 'object' ? b : {}; } catch { return {}; }
}

export function handler(fn) {
  return async (req) => {
    try { return await fn(req); } catch (e) {
      console.error(e);
      return json({ error: '서버 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.' }, 500);
    }
  };
}

export function hashPin(pin) {
  const salt = randomBytes(16).toString('hex');
  return salt + ':' + scryptSync(pin, salt, 32).toString('hex');
}
export function checkPin(pin, stored) {
  const [salt, hash] = stored.split(':');
  return timingSafeEqual(scryptSync(pin, salt, 32), Buffer.from(hash, 'hex'));
}

// null이면 통과, 아니면 오류 응답
export function requireAdmin(req) {
  const expected = process.env.ADMIN_PASSWORD || '';
  if (expected.length < 4) return json({ error: 'ADMIN_PASSWORD를 4자 이상으로 설정해 주세요.' }, 503);
  let given = '';
  try { given = decodeURIComponent(req.headers.get('x-admin-password') || ''); } catch {}
  const h = (v) => createHash('sha256').update(v).digest();
  return timingSafeEqual(h(given), h(expected)) ? null : json({ error: '관리자 비밀번호가 맞지 않습니다.' }, 401);
}
