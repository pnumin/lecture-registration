begin;

create table public.lectures (
  id uuid primary key default gen_random_uuid(),
  title text not null check (btrim(title) <> ''),
  starts_at timestamptz not null,
  venue text not null check (btrim(venue) <> ''),
  registration_opens_at timestamptz not null,
  registration_closes_at timestamptz not null,
  capacity integer check (capacity > 0),
  contact text not null check (btrim(contact) <> ''),
  check (registration_opens_at < registration_closes_at)
);

create table public.registrations (
  id uuid primary key default gen_random_uuid(),
  lecture_id uuid not null references public.lectures(id),
  student_number text not null check (char_length(student_number) between 1 and 32),
  student_name text not null check (char_length(student_name) between 1 and 80),
  created_at timestamptz not null default clock_timestamp(),
  unique (lecture_id, student_number)
);

create index registration_roster_order
  on public.registrations (lecture_id, created_at desc, id desc);

create table public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade
);

alter table public.lectures enable row level security;
alter table public.registrations enable row level security;
alter table public.admin_users enable row level security;

revoke all on public.lectures, public.registrations, public.admin_users
  from public, anon, authenticated, service_role;
grant select on public.lectures, public.registrations, public.admin_users to service_role;
grant insert on public.registrations to service_role;
grant update (id) on public.lectures to service_role;

create function public.lecture_public_status(p_lecture_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'title', lecture.title,
    'starts_at', lecture.starts_at,
    'venue', lecture.venue,
    'registration_opens_at', lecture.registration_opens_at,
    'registration_closes_at', lecture.registration_closes_at,
    'capacity', lecture.capacity,
    'contact', lecture.contact,
    'status', case
      when statement_timestamp() < lecture.registration_opens_at then 'not_open'
      when statement_timestamp() >= lecture.registration_closes_at then 'closed'
      when lecture.capacity is not null and exists (
        select 1 from public.registrations
        where lecture_id = lecture.id offset (lecture.capacity - 1) limit 1
      ) then 'full'
      else 'open'
    end
  )
  from public.lectures as lecture
  where lecture.id = p_lecture_id;
$$;

create function public.register_lecture(p_lecture_id uuid, p_student_number text, p_student_name text)
returns text
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  lecture public.lectures%rowtype;
  existing_name text;
  checked_at timestamptz;
begin
  select * into lecture from public.lectures where id = p_lecture_id for update;
  if not found then return 'lecture_unavailable'; end if;

  select student_name into existing_name
    from public.registrations
    where lecture_id = p_lecture_id and student_number = p_student_number;
  if found then
    return case when existing_name = p_student_name
      then 'already_registered' else 'number_conflict' end;
  end if;

  checked_at := clock_timestamp();
  if checked_at < lecture.registration_opens_at then return 'not_open'; end if;
  if checked_at >= lecture.registration_closes_at then return 'closed'; end if;
  if lecture.capacity is not null and exists (
    select 1 from public.registrations
    where lecture_id = p_lecture_id offset (lecture.capacity - 1) limit 1
  ) then return 'full'; end if;

  insert into public.registrations (lecture_id, student_number, student_name)
    values (p_lecture_id, p_student_number, p_student_name);
  return 'created';
end;
$$;

revoke all on function public.lecture_public_status(uuid)
  from public, anon, authenticated;
revoke all on function public.register_lecture(uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.lecture_public_status(uuid) to service_role;
grant execute on function public.register_lecture(uuid, text, text) to service_role;

commit;
