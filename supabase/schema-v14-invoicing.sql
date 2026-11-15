-- V14 invoice workspace. Run after V13.1 / V12.
alter table public.invoice_lines add column if not exists source_type text default 'free';
alter table public.invoice_lines add column if not exists source_item_id uuid references public.items(id);
alter table public.invoice_lines add column if not exists note text;
alter table public.invoices add column if not exists customer_snapshot jsonb;
alter table public.invoices add column if not exists deposit_deduction numeric(12,2) not null default 0;
alter table public.invoices add column if not exists invoice_total numeric(12,2) not null default 0;
alter table public.invoices add column if not exists message text;

create or replace function public.prepare_invoice_from_return(p_rental_id uuid)
returns uuid language plpgsql security definer set search_path=public as $$
declare iid uuid; req rental_requests%rowtype; rt rentals%rowtype;begin
 if not public.is_admin() then raise exception 'Geen adminrechten';end if;
 select * into rt from rentals where id=p_rental_id;select * into req from rental_requests where id=rt.request_id;
 insert into invoices(rental_id,status,subtotal,deposit_deduction,invoice_total,customer_snapshot)
 values(p_rental_id,'draft',0,coalesce(rt.deposit_paid,0),0,jsonb_build_object('first_name',req.first_name,'last_name',req.last_name,'email',req.email,'phone',req.phone,'address',req.address,'association_company',req.association_company,'vat_number',req.vat_number))
 on conflict(rental_id) do update set customer_snapshot=excluded.customer_snapshot,deposit_deduction=excluded.deposit_deduction,updated_at=now() returning id into iid;
 delete from invoice_lines where invoice_id=iid;
 -- Consumption: collected minus returned. Rental items: collected quantity, with return mismatch noted.
 insert into invoice_lines(invoice_id,description,quantity,unit_price,source_type,source_item_id,note)
 select iid,p.item_name_snapshot,
 case when i.stock_type='consumable' then greatest(coalesce(p.collected_quantity,p.prepared_quantity,0)-coalesce(p.returned_quantity,0),0) else coalesce(p.collected_quantity,p.prepared_quantity,0) end,
 0,case when i.stock_type='consumable' then 'consumption' else 'rental' end,p.item_id,
 case when i.stock_type='rental' and coalesce(p.returned_quantity,0)<>coalesce(p.collected_quantity,p.prepared_quantity,0) then 'Afwijking retour: afgehaald '||coalesce(p.collected_quantity,p.prepared_quantity,0)||', retour '||coalesce(p.returned_quantity,0) else p.return_note end
 from rental_pick_lines p join items i on i.id=p.item_id where p.rental_id=p_rental_id;
 update invoices x set subtotal=coalesce((select sum(line_total) from invoice_lines where invoice_id=iid),0),invoice_total=greatest(coalesce((select sum(line_total) from invoice_lines where invoice_id=iid),0)-coalesce(x.deposit_deduction,0),0) where x.id=iid;
 return iid;
end $$;
grant execute on function public.prepare_invoice_from_return(uuid) to authenticated;
