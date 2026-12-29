-- Supabase의 SQL Editor에 전체를 붙여넣고 실행하세요. 이전 버전을 이미 실행했어도 다시 실행하면 됩니다.
create schema if not exists extensions;
create extension if not exists btree_gist with schema extensions;

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  equipment text not null,
  day date not null,
  start_hour int not null check (start_hour between 0 and 23),
  end_hour int not null check (end_hour between 1 and 24),
  name text not null check (char_length(name) between 1 and 30),
  lab text not null check (char_length(lab) between 1 and 40),
  purpose text not null default '' check (char_length(purpose) <= 200),
  pin_hash text not null,
  pin_fails int not null default 0,
  locked_until timestamptz,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  reject_reason text not null default '' check (char_length(reject_reason) <= 200),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  check (end_hour > start_hour),
  -- 같은 장비의 겹치는 시간은 동시에 신청해도 하나만 저장됩니다.
  constraint no_overlap exclude using gist (
    equipment with =,
    day with =,
    int4range(start_hour, end_hour) with &&
  ) where (status in ('pending', 'approved'))
);

create index if not exists bookings_day on public.bookings (day);

-- 관리자가 등록하는 사용자 명단. 여기에 있는 이름만 신청할 수 있습니다.
create table if not exists public.members (
  id bigint generated always as identity primary key,
  professor text not null default '' check (char_length(professor) <= 30),
  lab text not null check (char_length(lab) between 1 and 40),
  name text not null unique check (char_length(name) between 1 and 30),
  note text not null default '' check (char_length(note) <= 100)
);

-- 신청 순서(한도 계산에 사용)
alter table public.bookings add column if not exists seq bigint generated always as identity;

-- 휴일 등 장비를 쓸 수 없는 날
create table if not exists public.closed_days (
  day date primary key,
  reason text not null default '' check (char_length(reason) <= 40)
);

-- 규정 위반으로 사용이 제한된 연구실(lab) 또는 사용자(name). until 날짜까지 적용
create table if not exists public.bans (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('lab', 'name')),
  target text not null check (char_length(target) between 1 and 40),
  until date not null,
  reason text not null default '' check (char_length(reason) <= 100)
);

-- 이전 버전에 있던 연락처 칸은 쓰지 않습니다.
alter table public.bookings drop column if exists contact;

-- Supabase 공개 API로는 표를 읽거나 쓸 수 없게 막습니다(사이트 서버만 접근).
alter table public.bookings enable row level security;
alter table public.members enable row level security;
alter table public.closed_days enable row level security;
alter table public.bans enable row level security;
