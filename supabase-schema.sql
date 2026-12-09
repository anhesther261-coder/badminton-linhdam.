-- Trung Tam Cau Long Linh Dam: Supabase schema
-- Run this whole file in Supabase Dashboard > SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  username text unique not null,
  role text not null default 'coach' check (role in ('admin','coach')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, username, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)), coalesce(new.raw_user_meta_data->>'username', split_part(new.email,'@',1)), 'coach')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and active = true);
$$;

create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  venue text not null,
  weekdays integer[] not null default '{}',
  start_time time not null,
  end_time time not null,
  starts_on date not null,
  ends_on date,
  status text not null default 'official' check (status in ('official','planned')),
  notes text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint valid_weekdays check (weekdays <@ array[0,1,2,3,4,5,6]::integer[]),
  constraint valid_time check (end_time > start_time)
);

create table if not exists public.coach_assignments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  coach_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(class_id, coach_id)
);

create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  coach_id uuid not null references public.profiles(id) on delete cascade,
  session_date date not null,
  confirmed_at timestamptz not null default now(),
  unique(class_id, coach_id, session_date)
);

alter table public.profiles enable row level security;
alter table public.classes enable row level security;
alter table public.coach_assignments enable row level security;
alter table public.attendance enable row level security;

drop policy if exists "profile self or admin read" on public.profiles;
create policy "profile self or admin read" on public.profiles for select to authenticated
using (id = auth.uid() or public.is_admin());
drop policy if exists "admin manage profiles" on public.profiles;
create policy "admin manage profiles" on public.profiles for all to authenticated
using (public.is_admin()) with check (public.is_admin());

drop policy if exists "assigned coaches and admin read classes" on public.classes;
create policy "assigned coaches and admin read classes" on public.classes for select to authenticated
using (public.is_admin() or exists (
  select 1 from public.coach_assignments a where a.class_id = classes.id and a.coach_id = auth.uid()
));
drop policy if exists "admin manage classes" on public.classes;
create policy "admin manage classes" on public.classes for all to authenticated
using (public.is_admin()) with check (public.is_admin());

drop policy if exists "coach own assignment or admin read" on public.coach_assignments;
create policy "coach own assignment or admin read" on public.coach_assignments for select to authenticated
using (coach_id = auth.uid() or public.is_admin());
drop policy if exists "admin manage assignments" on public.coach_assignments;
create policy "admin manage assignments" on public.coach_assignments for all to authenticated
using (public.is_admin()) with check (public.is_admin());

drop policy if exists "coach own attendance or admin read" on public.attendance;
create policy "coach own attendance or admin read" on public.attendance for select to authenticated
using (coach_id = auth.uid() or public.is_admin());
drop policy if exists "coach confirm assigned class" on public.attendance;
create policy "coach confirm assigned class" on public.attendance for insert to authenticated
with check (
  coach_id = auth.uid()
  and exists (select 1 from public.coach_assignments a where a.class_id = attendance.class_id and a.coach_id = auth.uid())
  and exists (select 1 from public.classes c where c.id = attendance.class_id and c.active = true and c.status = 'official')
);
drop policy if exists "admin manage attendance" on public.attendance;
create policy "admin manage attendance" on public.attendance for all to authenticated
using (public.is_admin()) with check (public.is_admin());

-- Starter schedule templates. No coach assignments are made automatically;
-- ADMIN must assign each class to the correct coaches before it appears in their accounts.
insert into public.classes (title, venue, weekdays, start_time, end_time, starts_on, status, notes)
select 'Lớp cơ bản – ca sáng', 'Sân 32 Đại Từ', array[0,6], '09:00', '11:00', '2026-12-13', 'official', 'Lịch khai giảng từ Chủ nhật 13/12/2026'
where not exists (select 1 from public.classes where title='Lớp cơ bản – ca sáng' and venue='Sân 32 Đại Từ');
insert into public.classes (title, venue, weekdays, start_time, end_time, starts_on, status, notes)
select 'Lớp cơ bản – ca chiều', 'Sân 32 Đại Từ', array[0,6], '15:30', '17:30', '2026-12-12', 'official', 'Lịch cuối tuần'
where not exists (select 1 from public.classes where title='Lớp cơ bản – ca chiều' and venue='Sân 32 Đại Từ');
insert into public.classes (title, venue, weekdays, start_time, end_time, starts_on, status, notes)
select 'Lớp cơ bản – ca tối', 'Sân Ngọc Vân', array[0,6], '19:00', '21:00', '2026-12-12', 'planned', 'Lịch DỰ KIẾN – chưa tính công cho đến khi ADMIN xác nhận chính thức'
where not exists (select 1 from public.classes where title='Lớp cơ bản – ca tối' and venue='Sân Ngọc Vân');
