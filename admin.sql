begin;

create schema if not exists vbs_private;
revoke all on schema vbs_private from public, anon, authenticated;

create table if not exists vbs_private.registration_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
revoke all on vbs_private.registration_admins from public, anon, authenticated;

insert into vbs_private.registration_admins(user_id)
select id
from auth.users
where lower(email) = 'riosdeaguavivaks@gmail.com'
  and email_confirmed_at is not null
on conflict (user_id) do nothing;

create or replace function public.vbs_admin_list(query_text text, page_index integer)
returns table (id uuid, child_name text, age text, submitted_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from vbs_private.registration_admins a where a.user_id = auth.uid()
  ) then
    raise exception 'VBS access denied' using errcode = '42501';
  end if;
  if page_index is null or page_index not between 0 and 100000 then
    raise exception 'Invalid page' using errcode = '22023';
  end if;

  return query
    select r.id, r.registration_data ->> 'childName',
           r.registration_data ->> 'age', r.submitted_at
    from public.vbs_2027_registrations r
    where strpos(
      lower(coalesce(r.registration_data ->> 'childName', '')),
      lower(left(btrim(coalesce(query_text, '')), 150))
    ) > 0 or btrim(coalesce(query_text, '')) = ''
    order by lower(r.registration_data ->> 'childName'), r.id
    limit 26 offset page_index * 25;
end;
$$;

create or replace function public.vbs_admin_detail(record_id uuid)
returns table (id uuid, submitted_at timestamptz, registration_data jsonb)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from vbs_private.registration_admins a where a.user_id = auth.uid()
  ) then
    raise exception 'VBS access denied' using errcode = '42501';
  end if;

  return query
    select r.id, r.submitted_at, r.registration_data
    from public.vbs_2027_registrations r
    where r.id = record_id;
end;
$$;

revoke all on function public.vbs_admin_list(text, integer), public.vbs_admin_detail(uuid)
from public, anon, authenticated;
grant execute on function public.vbs_admin_list(text, integer), public.vbs_admin_detail(uuid)
to authenticated;

commit;

select count(*) as administradores_activos from vbs_private.registration_admins;
