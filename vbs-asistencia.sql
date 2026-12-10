begin;

create table if not exists vbs_private.attendance (
  registration_id uuid not null references public.vbs_2027_registrations(id) on delete cascade,
  event_date date not null,
  action text not null check (action in ('entry', 'exit')),
  scanned_at timestamptz not null,
  scanned_by uuid references auth.users(id) on delete set null,
  primary key (registration_id, event_date, action)
);

revoke all on vbs_private.attendance from public, anon, authenticated;

create or replace function public.vbs_admin_scan(record_id uuid, scan_mode text)
returns table (
  child_name text, medical_alert boolean, entry_at timestamptz,
  exit_at timestamptz, recorded boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  operator_id uuid := auth.uid();
  scan_time timestamptz := statement_timestamp();
  local_date date := (scan_time at time zone 'America/Chicago')::date;
  data jsonb;
  inserted integer := 0;
begin
  if not exists (
    select 1 from vbs_private.registration_admins a where a.user_id = operator_id
  ) then
    raise exception 'VBS access denied' using errcode = '42501';
  end if;

  if scan_mode is null or scan_mode not in ('entry', 'exit', 'record') then
    raise exception 'Invalid scan mode' using errcode = '22023';
  end if;

  select r.registration_data into data
  from public.vbs_2027_registrations r where r.id = record_id;
  if not found then
    return;
  end if;

  if scan_mode in ('entry', 'exit') then
    insert into vbs_private.attendance (registration_id, event_date, action, scanned_at, scanned_by)
    values (record_id, local_date, scan_mode, scan_time, operator_id)
    on conflict (registration_id, event_date, action) do nothing;
    get diagnostics inserted = row_count;
  end if;

  return query
  select data ->> 'childName',
         coalesce(data ->> 'allergies' = 'yes', false)
           or coalesce(data ->> 'medications' = 'yes', false)
           or coalesce(data ->> 'medicalCondition' = 'yes', false),
         max(a.scanned_at) filter (where a.action = 'entry'),
         max(a.scanned_at) filter (where a.action = 'exit'),
         inserted = 1
  from vbs_private.attendance a
  where a.registration_id = record_id and a.event_date = local_date;
end;
$$;

revoke all on function public.vbs_admin_scan(uuid, text) from public, anon, authenticated;
grant execute on function public.vbs_admin_scan(uuid, text) to authenticated;

commit;
