begin;

create table if not exists public.vbs_2027_registrations (
  id uuid primary key,
  submitted_at timestamptz not null default now(),
  registration_data jsonb not null
);

alter table public.vbs_2027_registrations enable row level security;
revoke all on table public.vbs_2027_registrations from public, anon, authenticated;

create or replace function public.register_vbs_2027(registration_id uuid, registration_data jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  required_field text;
  medical_field text;
  child_age int;
  dob date;
begin
  if registration_id is null
      or registration_data is null
      or jsonb_typeof(registration_data) <> 'object'
      or octet_length(registration_data::text) > 10000 then
    raise exception 'Invalid registration' using errcode = '22023';
  end if;

  foreach required_field in array array[
    'childName', 'birthDate', 'age', 'gender', 'address', 'shirt',
    'allergies', 'medications', 'medicalCondition', 'guardianName',
    'relationship', 'guardianPhone', 'emergencyName', 'emergencyPhone',
    'medicalConsent', 'medicalSignature', 'medicalDate', 'waiverSignature',
    'photoConsent', 'photoGuardian', 'photoSignature', 'photoDate', 'waiverVersion'
  ] loop
    if jsonb_typeof(registration_data -> required_field) is distinct from 'string'
        or char_length(btrim(registration_data ->> required_field)) not between 1 and 300 then
      raise exception 'Invalid required registration field' using errcode = '22023';
    end if;
  end loop;

  child_age := (registration_data ->> 'age')::int;
  dob := (registration_data ->> 'birthDate')::date;
  if child_age not between 0 and 17
      or dob > current_date
      or registration_data ->> 'gender' not in ('male', 'female')
      or registration_data ->> 'shirt' not in ('XS', 'S', 'M', 'L', 'XL')
      or registration_data ->> 'medicalConsent' not in ('yes', 'no')
      or registration_data ->> 'photoConsent' not in ('yes', 'no')
      or registration_data ->> 'waiverVersion' <> 'rav-vbs-2027-v1' then
    raise exception 'Invalid registration value' using errcode = '22023';
  end if;

  perform (registration_data ->> 'medicalDate')::date, (registration_data ->> 'photoDate')::date;

  foreach medical_field in array array['allergies', 'medications', 'medicalCondition'] loop
    if registration_data ->> medical_field not in ('yes', 'no')
        or (registration_data ->> medical_field = 'yes' and (
          jsonb_typeof(registration_data -> (medical_field || 'Detail')) is distinct from 'string'
          or char_length(btrim(registration_data ->> (medical_field || 'Detail'))) not between 1 and 500
        )) then
      raise exception 'Invalid medical answer' using errcode = '22023';
    end if;
  end loop;

  insert into public.vbs_2027_registrations(id, registration_data)
  values ($1, $2)
  on conflict (id) do nothing;

  return registration_id;
end;
$$;

revoke all on function public.register_vbs_2027(uuid, jsonb) from public;
grant execute on function public.register_vbs_2027(uuid, jsonb) to anon, authenticated;

commit;
