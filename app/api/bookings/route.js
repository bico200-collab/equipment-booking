import { db } from '@/lib/db';
import { json, body, handler, hashPin, limitRows } from '@/lib/server';
import { EQUIPMENT, OPEN_HOUR, CLOSE_HOUR, APPLY_FROM, APPLY_UNTIL } from '@/lib/config';
import { nowKST, isDate, weekday, period, label, hh } from '@/lib/time';
import { bookingWeek, fixedHoliday, overLimits } from '@/lib/rules';

export const dynamic = 'force-dynamic';

// 공개 시간표: 사용 목적은 내보내지 않습니다.
export const GET = handler(async () => {
  const { days } = bookingWeek(nowKST());
  const sql = db();
  const rows = await sql`
    select id, equipment, day::text as day, start_hour, end_hour, name, lab, status
    from public.bookings
    where day between ${days[0]}::date and ${days[4]}::date and status in ('pending', 'approved')
    order by day, start_hour`;
  const off = await sql`select day::text as day, reason from public.closed_days
    where day between ${days[0]}::date and ${days[4]}::date`;
  return json({ bookings: rows, closedDays: Object.fromEntries(off.map((d) => [d.day, d.reason || '휴일'])) });
});

export const POST = handler(async (req) => {
  const b = await body(req);
  const text = (v) => (typeof v === 'string' ? v.trim() : '');
  const name = text(b.name), purpose = text(b.purpose);
  const { equipment, day, start, end, pin } = b;
  const now = nowKST();
  const week = bookingWeek(now);
  const bad = (m) => json({ error: m }, 400);

  if (week.closed) return json({ error: `신청은 평일 ${APPLY_FROM}~${APPLY_UNTIL}에만 받습니다.` }, 403);
  const eq = EQUIPMENT.find((e) => e.id === equipment);
  if (!eq) return bad('장비를 선택해 주세요.');
  if (!isDate(day) || !week.days.includes(day) || day < now.date) return bad('이번 주의 남은 평일만 신청할 수 있습니다.');
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < OPEN_HOUR || end > CLOSE_HOUR || end <= start)
    return bad(`${hh(OPEN_HOUR)}~${hh(CLOSE_HOUR)} 안에서 시간을 골라 주세요.`);
  if (day === now.date && start < now.hour) return bad('이미 지난 시간입니다.');
  if (!name || name.length > 30) return bad('이름을 30자 이내로 적어 주세요.');
  if (purpose.length > 200) return bad('사용 목적은 200자까지 적을 수 있습니다.');
  if (typeof pin !== 'string' || !/^\d{4}$/.test(pin)) return bad('취소용 비밀번호는 숫자 4자리입니다.');
  const sample = eq.samples?.[weekday(day)];
  if (sample && b.sampleOk !== true) return bad(`${weekday(day)}요일 ${eq.name}은 ${sample} 시료만 측정할 수 있습니다.`);

  const sql = db();
  const [closedDay] = await sql`select reason from public.closed_days where day = ${day}::date`;
  if (closedDay || fixedHoliday(day)) return bad('휴일에는 장비를 사용할 수 없습니다.');

  // 연구실은 명단에서 가져와 예약에 함께 저장합니다. 나중에 연구실을 옮겨도 지난 기록은 그대로입니다.
  const [member] = await sql`select name, lab from public.members where name = ${name}`;
  if (!member) return bad('사용자 명단에 없는 이름입니다. 등록된 이름 그대로 적거나 관리자에게 등록을 요청해 주세요.');

  const [ban] = await sql`select kind, until::text as until from public.bans
    where until >= ${day}::date and ((kind = 'lab' and target = ${member.lab}) or (kind = 'name' and target = ${member.name}))
    order by until desc limit 1`;
  if (ban) return json({ error: `${ban.kind === 'lab' ? '소속 연구실은' : '이 사용자는'} ${label(ban.until)}까지 장비 사용이 제한되어 있습니다. 관리자에게 문의해 주세요.` }, 403);

  try {
    const [row] = await sql`
      insert into public.bookings (equipment, day, start_hour, end_hour, name, lab, purpose, pin_hash)
      values (${equipment}, ${day}::date, ${start}, ${end}, ${member.name}, ${member.lab}, ${purpose}, ${hashPin(pin)})
      returning id`;
    const { from, to } = period(day, 'week');
    const rows = await limitRows(sql, from, to);
    const mine = rows.find((r) => r.id === row.id);
    return json({ id: row.id, over: mine ? overLimits(mine, rows) : [] }, 201);
  } catch (e) {
    if (e.code === '23P01') return json({ error: '방금 다른 분이 이 시간을 신청했습니다. 다른 시간을 골라 주세요.' }, 409);
    throw e;
  }
});
