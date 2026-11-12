-- FieldOps V9: editable quote requests, availability analysis and rental operations.
-- Run after the corrected V8 migration.

alter table public.rental_request_lines add column if not exists is_free_line boolean not null default false;
alter table public.rental_request_lines add column if not exists customer_visible_note text;
alter table public.rental_request_lines add column if not exists sort_order integer not null default 100;
alter table public.rental_requests add column if not exists quote_message text;
alter table public.rental_requests add column if not exists confirmed_quote_revision_id uuid references public.quote_revisions(id);

create table if not exists public.rentals(
 id uuid primary key default gen_random_uuid(),
 request_id uuid unique not null references public.rental_requests(id) on delete restrict,
 rental_number text unique not null,
 status text not null default 'reserved' check(status in('reserved','picking','ready_for_pickup','collected','returned','inspection','closed','cancelled')),
 rental_date date not null,
 pickup_date date,
 return_date date,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create sequence if not exists public.rental_number_seq start 1;

create table if not exists public.rental_pick_lines(
 id uuid primary key default gen_random_uuid(),
 rental_id uuid not null references public.rentals(id) on delete cascade,
 item_id uuid references public.items(id),
 item_name_snapshot text not null,
 required_quantity numeric not null check(required_quantity>=0),
 prepared_quantity numeric not null default 0 check(prepared_quantity>=0),
 returned_quantity numeric not null default 0 check(returned_quantity>=0),
 damaged_quantity numeric not null default 0 check(damaged_quantity>=0),
 note text,
 unique(rental_id,item_id)
);

alter table public.rentals enable row level security;
alter table public.rental_pick_lines enable row level security;
do $$ begin
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='rentals' and policyname='admin manages rentals') then create policy "admin manages rentals" on public.rentals for all using(public.is_admin()) with check(public.is_admin()); end if;
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='rental_pick_lines' and policyname='admin manages rental pick lines') then create policy "admin manages rental pick lines" on public.rental_pick_lines for all using(public.is_admin()) with check(public.is_admin()); end if;
end $$;

-- Flatten commercial lines (packages/products) into item requirements.
create or replace function public.request_item_requirements(p_request_id uuid)
returns table(item_id uuid,item_name text,required_quantity numeric)
language sql stable set search_path=public as $$
with commercial as (
 select l.line_type,l.source_id,l.quantity
 from rental_request_lines l where l.request_id=p_request_id and l.source_id is not null
), product_need as (
 select c.source_id product_id,c.quantity qty from commercial c where c.line_type='product'
 union all
 select pp.product_id,c.quantity*pp.quantity from commercial c join package_products pp on pp.package_id=c.source_id where c.line_type='package'
), auto_need as (
 select r.target_product_id product_id,t.output_quantity qty
 from product_need pn join dependency_rules r on r.source_product_id=pn.product_id and r.active
 join dependency_rule_tiers t on t.rule_id=r.id and pn.qty between t.min_quantity and t.max_quantity
), all_products as (
 select * from product_need union all select * from auto_need
)
select i.id,i.name,sum(ap.qty*pi.quantity)::numeric
from all_products ap join product_items pi on pi.product_id=ap.product_id join items i on i.id=pi.item_id
group by i.id,i.name;
$$;
grant execute on function public.request_item_requirements(uuid) to authenticated;

-- Green: enough even with valid open offers. Orange: enough without other valid offers. Red: not enough after hard reservations.
create or replace function public.request_availability(p_request_id uuid)
returns table(item_id uuid,item_name text,required_quantity numeric,total_stock numeric,hard_reserved numeric,semi_reserved numeric,available_hard numeric,available_worst numeric,availability_status text)
language sql stable set search_path=public as $$
with req as (select * from request_item_requirements(p_request_id)), target as(select rental_date from rental_requests where id=p_request_id),
hard as (
 select pr.item_id,sum(pr.required_quantity) qty from rental_pick_lines pr join rentals r on r.id=pr.rental_id,target t
 where r.status not in('closed','cancelled') and r.rental_date=t.rental_date group by pr.item_id
), semi as (
 select q.item_id,sum(q.required_quantity) qty from rental_requests rr cross join lateral request_item_requirements(rr.id) q,target t
 where rr.id<>p_request_id and rr.rental_date=t.rental_date and rr.semi_reserved_until>=current_date and rr.quote_status in('sent','waiting_customer','accepted','deposit_open') group by q.item_id
)
select req.item_id,req.item_name,req.required_quantity,i.stock_quantity-coalesce(i.blocked_quantity,0),coalesce(h.qty,0),coalesce(s.qty,0),
(i.stock_quantity-coalesce(i.blocked_quantity,0)-coalesce(h.qty,0)),
(i.stock_quantity-coalesce(i.blocked_quantity,0)-coalesce(h.qty,0)-coalesce(s.qty,0)),
case when i.stock_quantity-coalesce(i.blocked_quantity,0)-coalesce(h.qty,0)<req.required_quantity then 'red'
 when i.stock_quantity-coalesce(i.blocked_quantity,0)-coalesce(h.qty,0)-coalesce(s.qty,0)<req.required_quantity then 'orange' else 'green' end
from req join items i on i.id=req.item_id left join hard h on h.item_id=req.item_id left join semi s on s.item_id=req.item_id;
$$;
grant execute on function public.request_availability(uuid) to authenticated;

create or replace function public.confirm_quote_and_create_rental(p_request_id uuid,p_revision_id uuid)
returns uuid language plpgsql security definer set search_path=public as $$
declare rid uuid; rn text; req rental_requests%rowtype;
begin
 if not public.is_admin() then raise exception 'Geen adminrechten';end if;
 select * into req from rental_requests where id=p_request_id for update;
 if req.deposit_received_at is null then raise exception 'Voorschot is nog niet als ontvangen gemarkeerd';end if;
 rn:='VR-'||to_char(current_date,'YYYY')||'-'||lpad(nextval('rental_number_seq')::text,5,'0');
 insert into rentals(request_id,rental_number,status,rental_date,pickup_date,return_date) values(p_request_id,rn,'reserved',req.rental_date,coalesce(req.pickup_date,req.rental_date),coalesce(req.return_date,req.rental_date)) returning id into rid;
 insert into rental_pick_lines(rental_id,item_id,item_name_snapshot,required_quantity) select rid,item_id,item_name,required_quantity from request_item_requirements(p_request_id);
 update rental_requests set quote_status='reserved',confirmed_quote_revision_id=p_revision_id,semi_reserved_until=null,updated_at=now() where id=p_request_id;
 insert into rental_request_status_history(request_id,new_status,note,changed_by) values(p_request_id,'reserved','Offerte bevestigd en verhuurdossier '||rn||' aangemaakt',auth.uid());
 return rid;
end $$;
grant execute on function public.confirm_quote_and_create_rental(uuid,uuid) to authenticated;
