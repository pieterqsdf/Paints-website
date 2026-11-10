-- Run after schema.sql and after creating your user in Authentication > Users.
-- Replace the email below. This query is safe to rerun.
insert into public.profiles(id,full_name,role)
select id,'Pieter Dheedene','admin' from auth.users where email='YOUR_EMAIL_HERE'
on conflict(id) do update set full_name=excluded.full_name,role='admin';

-- Profile policies needed by the authenticated user.
alter table public.profiles enable row level security;
do $$ begin
 create policy "user reads own profile" on public.profiles for select using(auth.uid()=id or public.is_admin());
exception when duplicate_object then null; end $$;
