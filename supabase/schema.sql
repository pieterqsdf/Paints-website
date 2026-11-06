-- Starter schema for the paintball rental platform
create extension if not exists pgcrypto;
create type stock_type as enum ('rental','consumable');
create type dossier_status as enum ('request','quote','approved','reserved','picking','ready','collected','returned','inspection','closed','cancelled');

create table profiles (id uuid primary key references auth.users(id) on delete cascade, full_name text, phone text, role text not null default 'customer' check(role in ('customer','admin')), created_at timestamptz default now());
create table items (id uuid primary key default gen_random_uuid(), name text not null, sku text unique not null, stock_type stock_type not null, stock_quantity numeric not null default 0, reserved_quantity numeric not null default 0, reorder_level numeric default 0, active boolean default true, created_at timestamptz default now());
create table products (id uuid primary key default gen_random_uuid(), name text not null, slug text unique not null, description text, unit_price numeric(12,2) not null default 0, active boolean default true, created_at timestamptz default now());
create table product_items (product_id uuid references products(id) on delete cascade, item_id uuid references items(id) on delete restrict, quantity numeric not null check(quantity>0), primary key(product_id,item_id));
create table packages (id uuid primary key default gen_random_uuid(), name text not null, slug text unique not null, description text, active boolean default true);
create table package_products (package_id uuid references packages(id) on delete cascade, product_id uuid references products(id), quantity numeric not null check(quantity>0), reserve_ratio numeric not null default 0, reserve_minimum numeric not null default 0, primary key(package_id,product_id));
create table dossiers (id uuid primary key default gen_random_uuid(), dossier_number text unique not null, customer_id uuid references profiles(id), status dossier_status default 'request', start_at timestamptz not null, end_at timestamptz not null, notes text, subtotal numeric(12,2) default 0, deposit_amount numeric(12,2) default 0, deposit_paid_at timestamptz, created_at timestamptz default now());
create table dossier_lines (id uuid primary key default gen_random_uuid(), dossier_id uuid references dossiers(id) on delete cascade, product_id uuid references products(id), description text not null, quantity numeric not null check(quantity>0), unit_price numeric(12,2) not null default 0);
create table stock_movements (id uuid primary key default gen_random_uuid(), item_id uuid references items(id), dossier_id uuid references dossiers(id), quantity numeric not null, movement_type text not null check(movement_type in ('manual_adjustment','reservation','consumption','return','correction')), note text, created_at timestamptz default now(), created_by uuid references profiles(id));
create table signatures (id uuid primary key default gen_random_uuid(), dossier_id uuid references dossiers(id) on delete cascade, stage text not null check(stage in ('collection','return')), signer_name text not null, storage_path text not null, signed_at timestamptz default now());

alter table profiles enable row level security; alter table dossiers enable row level security; alter table dossier_lines enable row level security;
create policy "customers read own profile" on profiles for select using(auth.uid()=id);
create policy "customers read own dossiers" on dossiers for select using(customer_id=auth.uid());
create policy "customers create requests" on dossiers for insert with check(customer_id=auth.uid() and status='request');
create policy "customers read own lines" on dossier_lines for select using(exists(select 1 from dossiers d where d.id=dossier_id and d.customer_id=auth.uid()));
-- Add admin policies after defining a secure custom-claims or role function.
