-- FieldOps v7: rental requests and quote processing. Rerunnable after previous schemas.
do $$ begin create type rental_request_status as enum ('requested','under_review','quote_ready','quote_sent','customer_accepted','customer_rejected','cancelled'); exception when duplicate_object then null; end $$;

create sequence if not exists public.rental_request_number_seq start 1001;

create table if not exists public.rental_requests(
 id uuid primary key default gen_random_uuid(),
 request_number text unique not null default ('PA-'||to_char(current_date,'YYYY')||'-'||lpad(nextval('public.rental_request_number_seq')::text,5,'0')),
 status rental_request_status not null default 'requested',
 first_name text not null,
 last_name text not null,
 email text not null,
 phone text,
 address text,
 association_company text,
 vat_number text,
 rental_date date not null,
 return_date date,
 participant_count integer check(participant_count is null or participant_count>0),
 delivery_method text not null check(delivery_method in('pickup','delivery')),
 delivery_municipality text,
 remarks text,
 location_confirmed boolean not null default false,
 subtotal numeric(12,2) not null default 0,
 delivery_price numeric(12,2) not null default 0,
 total_price numeric(12,2) generated always as (subtotal+delivery_price) stored,
 admin_notes text,
 quote_valid_until date,
 submitted_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 constraint delivery_municipality_required check(delivery_method<>'delivery' or nullif(trim(delivery_municipality),'') is not null)
);

create table if not exists public.rental_request_lines(
 id uuid primary key default gen_random_uuid(),
 request_id uuid not null references public.rental_requests(id) on delete cascade,
 line_type text not null check(line_type in('package','product','automatic')),
 source_id uuid,
 name_snapshot text not null,
 quantity numeric not null check(quantity>0),
 unit_price numeric(12,2) not null default 0,
 line_total numeric(12,2) generated always as (quantity*unit_price) stored,
 created_at timestamptz not null default now()
);

create table if not exists public.rental_request_status_history(
 id uuid primary key default gen_random_uuid(),
 request_id uuid not null references public.rental_requests(id) on delete cascade,
 old_status rental_request_status,
 new_status rental_request_status not null,
 note text,
 changed_by uuid references auth.users(id),
 changed_at timestamptz not null default now()
);

alter table public.rental_requests enable row level security;
alter table public.rental_request_lines enable row level security;
alter table public.rental_request_status_history enable row level security;

do $$ begin
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='rental_requests' and policyname='admin manages rental requests') then create policy "admin manages rental requests" on public.rental_requests for all using(public.is_admin()) with check(public.is_admin()); end if;
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='rental_request_lines' and policyname='admin manages rental request lines') then create policy "admin manages rental request lines" on public.rental_request_lines for all using(public.is_admin()) with check(public.is_admin()); end if;
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='rental_request_status_history' and policyname='admin reads rental request history') then create policy "admin reads rental request history" on public.rental_request_status_history for select using(public.is_admin()); end if;
end $$;

-- Secure public submission. Visitors cannot read back requests or change prices.
create or replace function public.submit_rental_request(payload jsonb, cart_lines jsonb)
returns table(request_id uuid,request_number text)
language plpgsql security definer set search_path=public as $$
declare rid uuid; rnumber text; subtotal_value numeric:=0; line jsonb;
begin
 if nullif(trim(payload->>'first_name'),'') is null or nullif(trim(payload->>'last_name'),'') is null or nullif(trim(payload->>'email'),'') is null or nullif(payload->>'rental_date','') is null then raise exception 'Verplichte gegevens ontbreken'; end if;
 if payload->>'delivery_method'='delivery' and nullif(trim(payload->>'delivery_municipality'),'') is null then raise exception 'Gemeente is verplicht bij levering'; end if;
 if jsonb_array_length(cart_lines)=0 then raise exception 'Mijn aanvraag is leeg'; end if;
 for line in select * from jsonb_array_elements(cart_lines) loop subtotal_value:=subtotal_value+(coalesce((line->>'quantity')::numeric,0)*coalesce((line->>'unit_price')::numeric,0)); end loop;
 insert into rental_requests(first_name,last_name,email,phone,address,association_company,vat_number,rental_date,return_date,participant_count,delivery_method,delivery_municipality,remarks,location_confirmed,subtotal)
 values(trim(payload->>'first_name'),trim(payload->>'last_name'),lower(trim(payload->>'email')),nullif(trim(payload->>'phone'),''),nullif(trim(payload->>'address'),''),nullif(trim(payload->>'association_company'),''),nullif(trim(payload->>'vat_number'),''),(payload->>'rental_date')::date,nullif(payload->>'return_date','')::date,nullif(payload->>'participant_count','')::integer,payload->>'delivery_method',nullif(trim(payload->>'delivery_municipality'),''),nullif(trim(payload->>'remarks'),''),coalesce((payload->>'location_confirmed')::boolean,false),subtotal_value)
 returning id,rental_requests.request_number into rid,rnumber;
 insert into rental_request_lines(request_id,line_type,source_id,name_snapshot,quantity,unit_price)
 select rid,case when x->>'type'='package' then 'package' else 'product' end,nullif(x->>'id','')::uuid,x->>'name',(x->>'quantity')::numeric,(x->>'unit_price')::numeric from jsonb_array_elements(cart_lines)x;
 insert into rental_request_status_history(request_id,new_status,note) values(rid,'requested','Aanvraag ingediend via website');
 return query select rid,rnumber;
end $$;
grant execute on function public.submit_rental_request(jsonb,jsonb) to anon,authenticated;

create or replace function public.set_rental_request_status(p_request_id uuid,p_status rental_request_status,p_note text default null)
returns void language plpgsql security definer set search_path=public as $$ declare old rental_request_status; begin if not public.is_admin() then raise exception 'Geen adminrechten'; end if;select status into old from rental_requests where id=p_request_id for update;update rental_requests set status=p_status,updated_at=now() where id=p_request_id;insert into rental_request_status_history(request_id,old_status,new_status,note,changed_by)values(p_request_id,old,p_status,p_note,auth.uid());end $$;
grant execute on function public.set_rental_request_status(uuid,rental_request_status,text) to authenticated;

create index if not exists idx_rental_requests_status_date on public.rental_requests(status,rental_date);
create index if not exists idx_rental_request_lines_request on public.rental_request_lines(request_id);
