create or replace function public.labellens_handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    new.email
  )
  on conflict (id) do nothing;

  insert into public.user_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

revoke all on function public.labellens_handle_new_user() from public, anon, authenticated;

drop trigger if exists labellens_on_auth_user_created on auth.users;
create trigger labellens_on_auth_user_created
  after insert on auth.users
  for each row execute function public.labellens_handle_new_user();

insert into public.profiles (id, full_name, email)
select
  users.id,
  nullif(btrim(users.raw_user_meta_data ->> 'full_name'), ''),
  users.email
from auth.users as users
on conflict (id) do nothing;

insert into public.user_preferences (user_id)
select profiles.id
from public.profiles
on conflict (user_id) do nothing;
