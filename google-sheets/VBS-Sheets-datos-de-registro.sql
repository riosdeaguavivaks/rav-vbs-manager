begin;

create or replace function public.vbs_2027_sheet_details(
  sync_token text,
  after_id uuid default null
)
returns table (id uuid, submitted_at timestamptz, child_name text, age integer, shirt text,
  birth_date text,
  gender text,
  address text,
  allergies text,
  allergies_detail text,
  medications text,
  medications_detail text,
  medical_condition text,
  medical_condition_detail text,
  guardian_name text,
  relationship text,
  guardian_phone text,
  emergency_name text,
  emergency_phone text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if sync_token is null or length(sync_token) <> 64 or not exists (
    select 1 from vbs_private.sheets_key k
    where k.key_hash = sha256(convert_to(sync_token, 'UTF8'))
  ) then
    raise exception 'Invalid syncing credential' using errcode = '42501';
  end if;

  return query
  select r.id, r.submitted_at, r.registration_data ->> 'childName',
         (r.registration_data ->> 'age')::integer, r.registration_data ->> 'shirt',
         r.registration_data ->> 'birthDate',
         r.registration_data ->> 'gender',
         r.registration_data ->> 'address',
         r.registration_data ->> 'allergies',
         r.registration_data ->> 'allergiesDetail',
         r.registration_data ->> 'medications',
         r.registration_data ->> 'medicationsDetail',
         r.registration_data ->> 'medicalCondition',
         r.registration_data ->> 'medicalConditionDetail',
         r.registration_data ->> 'guardianName',
         r.registration_data ->> 'relationship',
         r.registration_data ->> 'guardianPhone',
         r.registration_data ->> 'emergencyName',
         r.registration_data ->> 'emergencyPhone'
  from public.vbs_2027_registrations r
  where after_id is null or r.id > after_id
  order by r.id
  limit 300;
end;
$$;

revoke all on function public.vbs_2027_sheet_details(text, uuid) from public, anon, authenticated;
grant execute on function public.vbs_2027_sheet_details(text, uuid) to anon, authenticated;

commit;

