import { APPLY_FROM, APPLY_UNTIL, FIXED_HOLIDAYS, USER_DAY_HOURS, LAB_WEEK_HOURS } from './config';
import { addDays, isWeekend, period } from './time';

// 지금 예약을 다루는 주(월~금). 주말에는 다음 주를 보여주되 월요일 접수 시각까지 닫아 둡니다.
export function bookingWeek(now) {
  const monday = isWeekend(now.date) ? addDays(period(now.date, 'week').to, 1) : period(now.date, 'week').from;
  return {
    days: [0, 1, 2, 3, 4].map((n) => addDays(monday, n)),
    closed: isWeekend(now.date) || now.time < APPLY_FROM || now.time >= APPLY_UNTIL,
  };
}
export const fixedHoliday = (day) => FIXED_HOLIDAYS[day.slice(5)];

const hours = (r) => r.end_hour - r.start_hour;

// row를 승인하면 넘게 되는 한도. rows: 같은 주의 승인, 대기 예약
export function overLimits(row, rows) {
  const { from, to } = period(row.day, 'week');
  const before = rows.filter((r) => r.id !== row.id && r.day >= from && r.day <= to && (r.status !== 'pending' || +r.seq < +row.seq));
  const sum = (f) => before.filter(f).reduce((n, r) => n + hours(r), hours(row));
  const out = [];
  const person = sum((r) => r.name === row.name && r.day === row.day && r.equipment === row.equipment);
  if (person > USER_DAY_HOURS) out.push(`1인 하루 ${person}시간 (한도 ${USER_DAY_HOURS}시간)`);
  const lab = sum((r) => r.lab === row.lab && r.equipment === row.equipment);
  if (lab > LAB_WEEK_HOURS) out.push(`연구실 주 ${lab}시간 (한도 ${LAB_WEEK_HOURS}시간)`);
  return out;
}
