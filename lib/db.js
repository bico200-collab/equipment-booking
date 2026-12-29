import postgres from 'postgres';

// Supabase Transaction pooler(6543)는 prepared statement를 지원하지 않아 꺼 둡니다.
export function db() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL이 설정되지 않았습니다.');
  globalThis.__sql ??= postgres(process.env.DATABASE_URL, { prepare: false, max: 3, idle_timeout: 20 });
  return globalThis.__sql;
}
