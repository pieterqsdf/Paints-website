-- V11 fixes enum/status history and adds structured operational snapshots.
-- Run after V10.

alter table public.rental_pick_lines add column if not exists prepared_confirmed boolean not null default false;
alter table public.rental_pick_lines add column if not exists collected_quantity numeric;
alter table public.rental_pick_lines add column if not exists collected_confirmed boolean not null default false;
alter table public.rental_pick_lines add column if not exists return_confirmed boolean not null default false;
alter table public.rental_pick_lines add column if not exists return_note text;

-- Fix V8 function: rental_request_status enum does not contain deposit_received.
create or replace function public.mark_deposit_received(p_request_id uuid,p_amount numeric,p_method text,p_reference text,p_note text)
returns void language plpgsql security definer set search_path=public as $$
begin
 if not public.is_admin() then raise exception 'Geen adminrechten'; end if;
 update rental_requests set deposit_amount=p_amount,deposit_received_at=now(),deposit_method=p_method,deposit_reference=p_reference,deposit_note=p_note,updated_at=now() where id=p_request_id;
 -- rental_request_status supports approved/reserved flow differently; use a valid historic state.
 insert into rental_request_status_history(request_id,new_status,note,changed_by)
 values(p_request_id,'approved','Voorschot manueel ontvangen: EUR '||p_amount,auth.uid());
end $$;
grant execute on function public.mark_deposit_received(uuid,numeric,text,text,text) to authenticated;

create table if not exists public.rental_documents(
 id uuid primary key default gen_random_uuid(),
 rental_id uuid not null references public.rentals(id) on delete cascade,
 document_type text not null check(document_type in('picking','handover','return')),
 created_at timestamptz not null default now(),
 created_by uuid references auth.users(id),
 line_snapshot jsonb not null,
 note text
);
alter table public.rental_documents enable row level security;
do $$ begin
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='rental_documents' and policyname='admin manages rental documents') then
  create policy "admin manages rental documents" on public.rental_documents for all using(public.is_admin()) with check(public.is_admin());
 end if;
end $$;

create table if not exists public.invoices(
 id uuid primary key default gen_random_uuid(), rental_id uuid unique not null references public.rentals(id) on delete restrict,
 status text not null default 'draft' check(status in('draft','ready','issued','paid','cancelled')),
 invoice_number text unique, invoice_date date, subtotal numeric(12,2) not null default 0,
 remarks text, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.invoice_lines(
 id uuid primary key default gen_random_uuid(), invoice_id uuid not null references public.invoices(id) on delete cascade,
 description text not null, quantity numeric not null default 1, unit_price numeric(12,2) not null default 0,
 line_total numeric(12,2) generated always as(quantity*unit_price) stored
);
alter table public.invoices enable row level security;alter table public.invoice_lines enable row level security;
do $$ begin
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='invoices' and policyname='admin manages invoices') then create policy "admin manages invoices" on public.invoices for all using(public.is_admin()) with check(public.is_admin()); end if;
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='invoice_lines' and policyname='admin manages invoice lines') then create policy "admin manages invoice lines" on public.invoice_lines for all using(public.is_admin()) with check(public.is_admin()); end if;
end $$;

create or replace function public.finish_return_to_invoice(p_rental_id uuid,p_note text default null)
returns uuid language plpgsql security definer set search_path=public as $$
declare iid uuid; reqid uuid;begin
 if not public.is_admin() then raise exception 'Geen adminrechten';end if;
 select request_id into reqid from rentals where id=p_rental_id;
 insert into rental_documents(rental_id,document_type,line_snapshot,note,created_by)
 select p_rental_id,'return',coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb),p_note,auth.uid() from rental_pick_lines x where x.rental_id=p_rental_id;
 insert into invoices(rental_id,status,subtotal,remarks) select p_rental_id,'draft',coalesce(rr.subtotal,0)+coalesce(rr.delivery_price,0),p_note from rental_requests rr where rr.id=reqid on conflict(rental_id) do update set updated_at=now() returning id into iid;
 update rentals set status='inspection',updated_at=now() where id=p_rental_id;
 return iid;
end $$;
grant execute on function public.finish_return_to_invoice(uuid,text) to authenticated;
