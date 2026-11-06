-- Run once in Supabase SQL Editor. Safe for a new project.
create extension if not exists pgcrypto;
do $$ begin create type stock_type as enum ('rental','consumable'); exception when duplicate_object then null; end $$;
create table if not exists profiles(id uuid primary key references auth.users(id) on delete cascade,full_name text,role text not null default 'customer' check(role in('customer','admin')),created_at timestamptz default now());
create table if not exists items(id uuid primary key default gen_random_uuid(),name text not null,sku text unique not null,stock_type stock_type not null,unit text not null default 'stuk',stock_quantity numeric not null default 0 check(stock_quantity>=0),blocked_quantity numeric not null default 0 check(blocked_quantity>=0),reorder_level numeric not null default 0,active boolean not null default true,created_at timestamptz default now());
create table if not exists products(id uuid primary key default gen_random_uuid(),name text not null,sku text unique not null,description text,unit_price numeric(12,2) not null default 0,active boolean not null default true,created_at timestamptz default now());
create table if not exists product_items(product_id uuid references products(id) on delete cascade,item_id uuid references items(id) on delete restrict,quantity numeric not null check(quantity>0),primary key(product_id,item_id));
create table if not exists packages(id uuid primary key default gen_random_uuid(),name text not null,slug text unique not null,description text,active boolean not null default true,created_at timestamptz default now());
create table if not exists package_products(package_id uuid references packages(id) on delete cascade,product_id uuid references products(id) on delete restrict,quantity numeric not null check(quantity>0),primary key(package_id,product_id));
create table if not exists dependency_rules(id uuid primary key default gen_random_uuid(),name text not null,source_product_id uuid not null references products(id) on delete cascade,target_product_id uuid not null references products(id) on delete restrict,active boolean not null default true,created_at timestamptz default now(),check(source_product_id<>target_product_id));
create table if not exists dependency_rule_tiers(id uuid primary key default gen_random_uuid(),rule_id uuid not null references dependency_rules(id) on delete cascade,min_quantity numeric not null check(min_quantity>=0),max_quantity numeric not null check(max_quantity>=min_quantity),output_quantity numeric not null check(output_quantity>=0),unique(rule_id,min_quantity,max_quantity));
create table if not exists stock_movements(id uuid primary key default gen_random_uuid(),item_id uuid not null references items(id),quantity numeric not null,movement_type text not null,note text,created_by uuid references profiles(id),created_at timestamptz default now());

create or replace function is_admin() returns boolean language sql stable security definer set search_path=public as $$select exists(select 1 from profiles where id=auth.uid() and role='admin')$$;
alter table profiles enable row level security;alter table items enable row level security;alter table products enable row level security;alter table product_items enable row level security;alter table packages enable row level security;alter table package_products enable row level security;alter table dependency_rules enable row level security;alter table dependency_rule_tiers enable row level security;alter table stock_movements enable row level security;
-- Public can read active catalogue; only admins can mutate.
do $$ begin
 create policy "public read items" on items for select using(active=true or is_admin());
 create policy "public read products" on products for select using(active=true or is_admin());
 create policy "public read product items" on product_items for select using(true);
 create policy "public read packages" on packages for select using(active=true or is_admin());
 create policy "public read package products" on package_products for select using(true);
 create policy "public read rules" on dependency_rules for select using(active=true or is_admin());
 create policy "public read tiers" on dependency_rule_tiers for select using(true);
exception when duplicate_object then null; end $$;
do $$ declare t text; begin foreach t in array array['items','products','product_items','packages','package_products','dependency_rules','dependency_rule_tiers','stock_movements'] loop execute format('create policy "admin all %s" on %I for all using (is_admin()) with check (is_admin())',t,t); end loop; exception when duplicate_object then null; end $$;

create or replace function evaluate_dependency(p_source_product uuid,p_quantity numeric) returns table(target_product_id uuid,output_quantity numeric,rule_name text) language sql stable as $$select r.target_product_id,t.output_quantity,r.name from dependency_rules r join dependency_rule_tiers t on t.rule_id=r.id where r.active and r.source_product_id=p_source_product and p_quantity between t.min_quantity and t.max_quantity$$;
