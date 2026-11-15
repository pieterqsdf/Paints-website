-- V13: customer profiles, Google/email login, secure customer portal, quote acceptance and admin management.
-- Run after V12.

alter table public.profiles add column if not exists first_name text;
alter table public.profiles add column if not exists last_name text;
alter table public.profiles add column if not exists phone text;
alter table public.profiles add column if not exists address text;
alter table public.profiles add column if not exists association_company text;
alter table public.profiles add column if not exists vat_number text;
alter table public.profiles add column if not exists updated_at timestamptz default now();

alter table public.rental_requests add column if not exists customer_user_id uuid references auth.users(id);
alter table public.quote_customer_feedback add column if not exists customer_user_id uuid references auth.users(id);
alter table public.quote_customer_feedback add column if not exists reservation_after_deposit_confirmed boolean not null default false;
alter table public.quote_customer_feedback add column if not exists permission_safe_location_confirmed boolean not null default false;

create table if not exists public.role_change_log(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 old_role text,
 new_role text not null,
 changed_by uuid references auth.users(id),
 changed_at timestamptz not null default now()
);
alter table public.role_change_log enable row level security;

-- Create/refresh a profile after first authentication, including Google OAuth users.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path=public as $$
begin
 insert into public.profiles(id,full_name,first_name,last_name,role)
 values(new.id,coalesce(new.raw_user_meta_data->>'full_name',new.raw_user_meta_data->>'name',split_part(new.email,'@',1)),new.raw_user_meta_data->>'given_name',new.raw_user_meta_data->>'family_name','customer')
 on conflict(id) do nothing;
 update public.rental_requests set customer_user_id=new.id where customer_user_id is null and lower(email)=lower(new.email) and new.email_confirmed_at is not null;
 return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert or update of email_confirmed_at on auth.users for each row execute procedure public.handle_new_user();

-- Link existing verified account to historical guest requests.
create or replace function public.claim_my_guest_requests()
returns integer language plpgsql security definer set search_path=public as $$
declare n integer; e text;begin
 select email into e from auth.users where id=auth.uid() and email_confirmed_at is not null;
 if e is null then raise exception 'E-mailadres is nog niet geverifieerd';end if;
 update rental_requests set customer_user_id=auth.uid() where customer_user_id is null and lower(email)=lower(e);
 get diagnostics n=row_count;return n;
end $$;
grant execute on function public.claim_my_guest_requests() to authenticated;

-- Customer policies: requests are visible only to their owner.
do $$ begin
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='rental_requests' and policyname='customers read own rental requests') then create policy "customers read own rental requests" on public.rental_requests for select to authenticated using(customer_user_id=auth.uid() or public.is_admin()); end if;
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='rental_request_lines' and policyname='customers read own request lines') then create policy "customers read own request lines" on public.rental_request_lines for select to authenticated using(exists(select 1 from rental_requests r where r.id=request_id and (r.customer_user_id=auth.uid() or public.is_admin()))); end if;
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='quote_revisions' and policyname='customers read sent quote revisions') then create policy "customers read sent quote revisions" on public.quote_revisions for select to authenticated using(status in('sent','accepted') and exists(select 1 from rental_requests r where r.id=request_id and r.customer_user_id=auth.uid()) or public.is_admin()); end if;
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='rentals' and policyname='customers read own rentals') then create policy "customers read own rentals" on public.rentals for select to authenticated using(exists(select 1 from rental_requests r where r.id=request_id and r.customer_user_id=auth.uid()) or public.is_admin()); end if;
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='invoices' and policyname='customers read own issued invoices') then create policy "customers read own issued invoices" on public.invoices for select to authenticated using(status in('issued','paid') and exists(select 1 from rentals rt join rental_requests rr on rr.id=rt.request_id where rt.id=rental_id and rr.customer_user_id=auth.uid()) or public.is_admin()); end if;
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='profiles' and policyname='users update own profile') then create policy "users update own profile" on public.profiles for update to authenticated using(id=auth.uid()) with check(id=auth.uid()); end if;
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='role_change_log' and policyname='admins read role log') then create policy "admins read role log" on public.role_change_log for select using(public.is_admin()); end if;
end $$;

-- Only a sent quote is eligible for acceptance. Every required check must be true.
create or replace function public.accept_my_quote(p_revision_id uuid,p_reservation_after_deposit boolean,p_permission_safe_location boolean,p_terms_accepted boolean)
returns void language plpgsql security definer set search_path=public as $$
declare q quote_revisions%rowtype; rid uuid;begin
 if not(p_reservation_after_deposit and p_permission_safe_location and p_terms_accepted) then raise exception 'Alle bevestigingen zijn verplicht';end if;
 select * into q from quote_revisions where id=p_revision_id and status='sent';
 if q.id is null then raise exception 'Deze offerte is niet beschikbaar voor aanvaarding';end if;
 select r.id into rid from rental_requests r where r.id=q.request_id and r.customer_user_id=auth.uid();
 if rid is null then raise exception 'Geen toegang tot deze offerte';end if;
 insert into quote_customer_feedback(quote_revision_id,feedback_type,terms_accepted,suitable_location_confirmed,reservation_after_deposit_confirmed,permission_safe_location_confirmed,customer_user_id)
 values(q.id,'accepted',true,true,true,true,auth.uid());
 update quote_revisions set status='accepted',confirmed_at=now() where id=q.id;
 update rental_requests set quote_status='deposit_open',updated_at=now() where id=rid;
 insert into rental_request_status_history(request_id,new_status,note,changed_by) values(rid,'customer_accepted','Klant heeft offerte online aanvaard; voorschot open',auth.uid());
end $$;
grant execute on function public.accept_my_quote(uuid,boolean,boolean,boolean) to authenticated;

-- Admin-only role updates. It is impossible to demote the final admin.
create or replace function public.admin_set_user_role(p_user_id uuid,p_new_role text)
returns void language plpgsql security definer set search_path=public as $$
declare old text; admin_count integer;begin
 if not public.is_admin() then raise exception 'Geen adminrechten';end if;
 if p_new_role not in('customer','admin') then raise exception 'Ongeldige rol';end if;
 select role into old from profiles where id=p_user_id for update;
 if old='admin' and p_new_role<>'admin' then select count(*) into admin_count from profiles where role='admin';if admin_count<=1 then raise exception 'De laatste admin kan niet verwijderd worden';end if;end if;
 update profiles set role=p_new_role,updated_at=now() where id=p_user_id;
 insert into role_change_log(user_id,old_role,new_role,changed_by) values(p_user_id,old,p_new_role,auth.uid());
end $$;
grant execute on function public.admin_set_user_role(uuid,text) to authenticated;
