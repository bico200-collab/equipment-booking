// 서버와 사용자 기기의 시간대와 관계없이 항상 한국 시간으로 계산합니다.
export function nowKST() {
  const d = new Date(Date.now() + 9 * 3600 * 1000);
  return { date: d.toISOString().slice(0, 10), hour: d.getUTCHours(), time: d.toISOString().slice(11, 16) };
}
export function addDays(date, n) {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function isDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !isNaN(d) && d.toISOString().slice(0, 10) === s;
}
export const weekday = (s) => '일월화수목금토'[new Date(s + 'T00:00:00Z').getUTCDay()];
export const label = (s) => `${+s.slice(5, 7)}월 ${+s.slice(8)}일 (${weekday(s)})`;
export const hh = (h) => String(h).padStart(2, '0') + ':00';
export const isWeekend = (s) => '토일'.includes(weekday(s));
// 집계 기간: 월요일~일요일 또는 그 달 1일~말일
export function period(day, unit) {
  if (unit === 'month') {
    const from = day.slice(0, 8) + '01';
    return { from, to: addDays(addDays(from, 31).slice(0, 8) + '01', -1) };
  }
  const from = addDays(day, -((new Date(day + 'T00:00:00Z').getUTCDay() + 6) % 7));
  return { from, to: addDays(from, 6) };
}
