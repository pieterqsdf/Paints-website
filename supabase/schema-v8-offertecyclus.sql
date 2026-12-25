-- FieldOps Paintball V8 - settings, terms, quote revisions, semi reservations and deposits.
-- Run after v7. Rerunnable where practical.
do $$ begin create type quote_cycle_status as enum ('new','checking','drafting','ready','sent','waiting_customer','change_requested','revising','accepted','deposit_open','deposit_received','reserved','rejected','expired','cancelled'); exception when duplicate_object then null; end $$;

create table if not exists public.company_settings(
 id integer primary key default 1 check(id=1), legal_name text not null default 'Paints VOF', trade_name text not null default 'Paints', address text, postal_code text, municipality text, country text default 'BelgiÃ«', phone text, email text, enterprise_number text, vat_number text, iban text, bic text, logo_url text, pickup_location text, quote_validity_days integer not null default 14 check(quote_validity_days>0), fixed_deposit numeric(12,2) not null default 0 check(fixed_deposit>=0), vat_exemption_text text, quote_footer text, default_email_subject text default 'Uw offerte van Paints', default_email_body text default 'Beste,\n\nIn bijlage vindt u onze offerte en de geldende algemene voorwaarden.\n\nMet vriendelijke groeten,\nPaints', updated_at timestamptz default now(), updated_by uuid references auth.users(id)
);
insert into public.company_settings(id) values(1) on conflict(id) do nothing;

create table if not exists public.terms_versions(
 id uuid primary key default gen_random_uuid(), version_code text unique not null, effective_date date not null, description text, storage_path text not null, original_filename text not null, is_active boolean not null default false, uploaded_at timestamptz not null default now(), uploaded_by uuid references auth.users(id)
);
create unique index if not exists one_active_terms on public.terms_versions(is_active) where is_active=true;

alter table public.rental_requests add column if not exists pickup_date date;
alter table public.rental_requests add column if not exists quote_status quote_cycle_status not null default 'new';
alter table public.rental_requests add column if not exists semi_reserved_until date;
alter table public.rental_requests add column if not exists deposit_amount numeric(12,2) not null default 0;
alter table public.rental_requests add column if not exists deposit_received_at timestamptz;
alter table public.rental_requests add column if not exists deposit_method text;
alter table public.rental_requests add column if not exists deposit_reference text;
alter table public.rental_requests add column if not exists deposit_note text;

create sequence if not exists public.quote_number_seq start 1;
create table if not exists public.quote_revisions(
 id uuid primary key default gen_random_uuid(), request_id uuid not null references public.rental_requests(id) on delete cascade, quote_number text not null, revision integer not null default 0, filename text not null, quote_date date not null default current_date, valid_until date not null, status quote_cycle_status not null default 'ready', subtotal numeric(12,2) not null default 0, delivery_price numeric(12,2) not null default 0, total_price numeric(12,2) not null default 0, deposit_amount numeric(12,2) not null default 0, company_snapshot jsonb not null, customer_snapshot jsonb not null, lines_snapshot jsonb not null, package_details_snapshot jsonb not null default '[]', terms_version_id uuid references public.terms_versions(id), terms_snapshot jsonb, email_subject text, email_body text, pdf_storage_path text, created_at timestamptz not null default now(), created_by uuid references auth.users(id), marked_sent_at timestamptz, unique(request_id,revision)
);

create table if not exists public.quote_customer_feedback(
 id uuid primary key default gen_random_uuid(), quote_revision_id uuid not null references public.quote_revisions(id) on delete cascade, feedback_type text not null check(feedback_type in('accepted','change_requested','rejected')), message text, terms_accepted boolean not null default false, suitable_location_confirmed boolean not null default false, submitted_at timestamptz not null default now()
);

alter table public.company_settings enable row level security;alter table public.terms_versions enable row level security;alter table public.quote_revisions enable row level security;alter table public.quote_customer_feedback enable row level security;
do $$ begin
 if not exists(select 1 from pg_policies where tablename='company_settings' and policyname='admin manages company settings') then create policy "admin manages company settings" on public.company_settings for all using(public.is_admin()) with check(public.is_admin()); end if;
 if not exists(select 1 from pg_policies where tablename='terms_versions' and policyname='admin manages terms') then create policy "admin manages terms" on public.terms_versions for all using(public.is_admin()) with check(public.is_admin()); end if;
 if not exists(select 1 from pg_policies where tablename='quote_revisions' and policyname='admin manages quote revisions') then create policy "admin manages quote revisions" on public.quote_revisions for all using(public.is_admin()) with check(public.is_admin()); end if;
 if not exists(select 1 from pg_policies where tablename='quote_customer_feedback' and policyname='admin reads feedback') then create policy "admin reads feedback" on public.quote_customer_feedback for select using(public.is_admin()); end if;
end $$;

insert into storage.buckets(id,name,public) values('terms','terms',false) on conflict(id) do nothing;
insert into storage.buckets(id,name,public) values('quotes','quotes',false) on conflict(id) do nothing;
do $$ begin
 if not exists(select 1 from pg_policies where table_name='objects' and policy_name='admins manage terms files') then create policy "admins manage terms files" on storage.objects for all to authenticated using(bucket_id='terms' and public.is_admin()) with check(bucket_id='terms' and public.is_admin()); end if;
 if not exists(select 1 from pg_policies where table_name='objects' and policy_name='admins manage quote files') then create policy "admins manage quote files" on storage.objects for all to authenticated using(bucket_id='quotes' and public.is_admin()) with check(bucket_id='quotes' and public.is_admin()); end if;
end $$;

create or replace function public.next_quote_identity(p_request_id uuid)
returns table(quote_number text,revision integer,filename text) language plpgsql security definer set search_path=public as $$
declare q text; rev int;begin if not public.is_admin() then raise exception 'Geen adminrechten';end if;select qr.quote_number,coalesce(max(qr.revision),-1)+1 into q,rev from quote_revisions qr where qr.request_id=p_request_id group by qr.quote_number;if q is null then q:='Offerte'||to_char(current_date,'YYYY')||nextval('public.quote_number_seq')::text;rev:=0;end if;return query select q,rev,q||'_'||lpad(rev::text,2,'0')||'.pdf';end $$;

grant execute on function public.next_quote_identity(uuid) to authenticated;

create or replace function public.mark_quote_sent(p_revision_id uuid)
returns void language plpgsql security definer set search_path=public as $$ declare rid uuid; until_date date;begin if not public.is_admin() then raise exception 'Geen adminrechten';end if;select request_id,valid_until into rid,until_date from quote_revisions where id=p_revision_id;update quote_revisions set status='sent',marked_sent_at=now() where id=p_revision_id;update rental_requests set quote_status='waiting_customer',semi_reserved_until=until_date,updated_at=now() where id=rid;insert into rental_request_status_history(request_id,new_status,note,changed_by) values(rid,'quote_sent','Offerte gemarkeerd als verzonden; materiaal semi-gereserveerd tot '||to_char(until_date,'DD/MM/YYYY'),auth.uid());end $$;
grant execute on function public.mark_quote_sent(uuid) to authenticated;

create or replace function public.mark_deposit_received(p_request_id uuid,p_amount numeric,p_method text,p_reference text,p_note text)
returns void language plpgsql security definer set search_path=public as $$ begin if not public.is_admin() then raise exception 'Geen adminrechten';end if;update rental_requests set quote_status='reserved',deposit_amount=p_amount,deposit_received_at=now(),deposit_method=p_method,deposit_reference=p_reference,deposit_note=p_note,semi_reserved_until=null,updated_at=now() where id=p_request_id;insert into rental_request_status_history(request_id,new_status,note,changed_by) values(p_request_id,'deposit_received','Voorschot manueel ontvangen: â‚¬ '||p_amount,auth.uid());end $$;
grant execute on function public.mark_deposit_received(uuid,numeric,text,text,text) to authenticated;

-- Existing v7 submit function still works. pickup_date is added in the V8 frontend after submission.
