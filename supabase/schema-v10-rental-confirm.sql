-- Confirming a sent offer moves the case to Rental / events immediately.
-- Deposit follow-up happens inside the rental workspace.
create or replace function public.confirm_quote_for_rental(p_request_id uuid,p_revision_id uuid)
returns uuid language plpgsql security definer set search_path=public as $$
declare rid uuid; rn text; req rental_requests%rowtype; rev quote_revisions%rowtype;
begin
 if not public.is_admin() then raise exception 'Geen adminrechten'; end if;
 select * into req from rental_requests where id=p_request_id for update;
 select * into rev from quote_revisions where id=p_revision_id and request_id=p_request_id;
 if rev.id is null then raise exception 'Offerteversie niet gevonden'; end if;
 if rev.status <> 'sent' then raise exception 'Alleen een verstuurde offerte kan bevestigd worden'; end if;
 select id into rid from rentals where request_id=p_request_id;
 if rid is null then
  rn:='VR-'||to_char(current_date,'YYYY')||'-'||lpad(nextval('rental_number_seq')::text,5,'0');
  insert into rentals(request_id,rental_number,status,rental_date,pickup_date,return_date)
  values(p_request_id,rn,'reserved',req.rental_date,coalesce(req.pickup_date,req.rental_date),coalesce(req.return_date,req.rental_date)) returning id into rid;
  insert into rental_pick_lines(rental_id,item_id,item_name_snapshot,required_quantity)
  select rid,item_id,item_name,required_quantity from request_item_requirements(p_request_id);
 end if;
 update quote_revisions set status='accepted' where id=p_revision_id;
 update rental_requests set quote_status='accepted',confirmed_quote_revision_id=p_revision_id,semi_reserved_until=null,updated_at=now() where id=p_request_id;
 insert into rental_request_status_history(request_id,new_status,note,changed_by) values(p_request_id,'customer_accepted','Offerte bevestigd; verhuurdossier aangemaakt',auth.uid());
 return rid;
end $$;
grant execute on function public.confirm_quote_for_rental(uuid,uuid) to authenticated;
