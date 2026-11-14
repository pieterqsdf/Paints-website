-- V12 operational + invoicing improvements. Run after V11.

alter table public.quote_revisions add column if not exists confirmed_at timestamptz;

alter table public.rentals add column if not exists deposit_required numeric(12,2) not null default 0;
alter table public.rentals add column if not exists deposit_paid numeric(12,2) not null default 0;
alter table public.rentals add column if not exists deposit_paid_at timestamptz;
alter table public.rentals add column if not exists deposit_method text;
alter table public.rentals add column if not exists deposit_reference text;

alter table public.invoices add column if not exists sent_at timestamptz;
alter table public.invoices add column if not exists paid_at timestamptz;
alter table public.invoices add column if not exists paid_amount numeric(12,2) not null default 0;
alter table public.invoices add column if not exists version integer not null default 0;
alter table public.invoices add column if not exists filename text;

create table if not exists public.invoice_versions(
 id uuid primary key default gen_random_uuid(),
 invoice_id uuid not null references public.invoices(id) on delete cascade,
 version integer not null,
 filename text not null,
 subtotal numeric(12,2) not null default 0,
 line_snapshot jsonb not null default '[]'::jsonb,
 created_at timestamptz not null default now(),
 sent_at timestamptz,
 unique(invoice_id,version)
);
alter table public.invoice_versions enable row level security;
do $$ begin
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='invoice_versions' and policyname='admin manages invoice versions') then
  create policy "admin manages invoice versions" on public.invoice_versions for all using(public.is_admin()) with check(public.is_admin());
 end if;
end $$;

create or replace function public.confirm_quote_for_rental(p_request_id uuid,p_revision_id uuid)
returns uuid language plpgsql security definer set search_path=public as $$
declare rid uuid; rn text; req rental_requests%rowtype; rev quote_revisions%rowtype; dep numeric:=0;
begin
 if not public.is_admin() then raise exception 'Geen adminrechten'; end if;
 select * into req from rental_requests where id=p_request_id for update;
 select * into rev from quote_revisions where id=p_revision_id and request_id=p_request_id;
 if rev.id is null then raise exception 'Offerteversie niet gevonden'; end if;
 if rev.status <> 'sent' then raise exception 'Alleen een verstuurde offerte kan bevestigd worden'; end if;
 select fixed_deposit into dep from company_settings where id=1;
 select id into rid from rentals where request_id=p_request_id;
 if rid is null then
  rn:='VR-'||to_char(current_date,'YYYY')||'-'||lpad(nextval('rental_number_seq')::text,5,'0');
  insert into rentals(request_id,rental_number,status,rental_date,pickup_date,return_date,deposit_required)
  values(p_request_id,rn,'reserved',req.rental_date,coalesce(req.pickup_date,req.rental_date),coalesce(req.return_date,req.rental_date),coalesce(dep,0)) returning id into rid;
  insert into rental_pick_lines(rental_id,item_id,item_name_snapshot,required_quantity)
  select rid,item_id,item_name,required_quantity from request_item_requirements(p_request_id);
 end if;
 update quote_revisions set status='accepted',confirmed_at=now() where id=p_revision_id;
 update rental_requests set quote_status='accepted',confirmed_quote_revision_id=p_revision_id,semi_reserved_until=null,updated_at=now() where id=p_request_id;
 insert into rental_request_status_history(request_id,new_status,note,changed_by) values(p_request_id,'customer_accepted','Offerte bevestigd; verhuurdossier aangemaakt',auth.uid());
 return rid;
end $$;
grant execute on function public.confirm_quote_for_rental(uuid,uuid) to authenticated;
