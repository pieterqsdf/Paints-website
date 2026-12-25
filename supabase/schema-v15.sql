-- V15: supplemental data model. Run only after earlier migrations and a backup.
create table if not exists public.document_references (
 id uuid primary key default gen_random_uuid(),
 request_id uuid references public.rental_requests(id),
 invoice_id uuid references public.invoices(id),
 document_kind text not null, storage_provider text not null default 'r2',
 object_key text not null unique, filename text not null, mime_type text not null,
 created_at timestamptz not null default now(), created_by uuid references auth.users(id)
);
alter table public.document_references enable row level security;
drop policy if exists "admin documents" on public.document_references;
create policy "admin documents" on public.document_references for all to authenticated using(public.is_admin()) with check(public.is_admin());
-- Do not change existing invoice numbering or historical invoice versions automatically.
-- Existing invoice drafts must be checked before issuing.
