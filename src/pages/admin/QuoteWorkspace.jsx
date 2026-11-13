import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useStore } from '../../lib/store';
import { addDaysISO, formatDateBE } from '../../lib/date';
import { buildQuotePdf, downloadPdf } from '../../lib/quotePdf';
import '../../v8.css';
import '../../v9.css';

export default function QuoteWorkspace() {
  const { id } = useParams();
  const { products, packages } = useStore();
  const [req, setReq] = useState(null);
  const [revisions, setRevisions] = useState([]);
  const [availability, setAvailability] = useState([]);
  const [settings, setSettings] = useState(null);
  const [terms, setTerms] = useState(null);
  const [editing, setEditing] = useState(false);
  const [previewBytes, setPreviewBytes] = useState(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [newProduct, setNewProduct] = useState('');
  const [free, setFree] = useState({ name: '', quantity: 1, unit_price: 0 });

  async function load() {
    setMsg('');
    const [a,b,c,d,e] = await Promise.all([
      supabase.from('rental_requests').select('*,rental_request_lines(*)').eq('id', id).single(),
      supabase.from('quote_revisions').select('*').eq('request_id', id).order('revision',{ascending:false}),
      supabase.rpc('request_availability',{p_request_id:id}),
      supabase.from('company_settings').select('*').eq('id',1).single(),
      supabase.from('terms_versions').select('*').eq('is_active',true).maybeSingle()
    ]);
    if(a.error)setMsg(a.error.message);else setReq(a.data);
    if(b.error)setMsg(b.error.message);else setRevisions(b.data||[]);
    if(c.error)setMsg(c.error.message);else setAvailability(c.data||[]);
    if(d.error)setMsg(d.error.message);else setSettings(d.data);
    if(e.error)setMsg(e.error.message);else setTerms(e.data);
  }
  useEffect(()=>{load()},[id]);
  const subtotal=useMemo(()=>req?(req.rental_request_lines||[]).reduce((s,x)=>s+(+x.quantity*+x.unit_price),0):0,[req]);
  if(!req||!settings)return <div className="panel">{msg||'Laden...'}</div>;

  const lineChange=(n,k,v)=>setReq(x=>({...x,rental_request_lines:x.rental_request_lines.map((l,i)=>i===n?{...l,[k]:v}:l)}));

  async function saveEdits(){setBusy(true);for(const l of req.rental_request_lines){const{error}=await supabase.from('rental_request_lines').update({quantity:+l.quantity,unit_price:+l.unit_price,customer_visible_note:l.customer_visible_note||null}).eq('id',l.id);if(error){setBusy(false);return setMsg(error.message)}}const{error}=await supabase.from('rental_requests').update({subtotal,quote_message:req.quote_message||null}).eq('id',id);setBusy(false);if(error)return setMsg(error.message);setEditing(false);setMsg('Aanvraag aangepast.');load()}
  async function addProduct(){const p=products.find(x=>x.id===newProduct);if(!p)return;const{error}=await supabase.from('rental_request_lines').insert({request_id:id,line_type:'product',source_id:p.id,name_snapshot:p.name,quantity:1,unit_price:p.unit_price});if(error)setMsg(error.message);else{setNewProduct('');load()}}
  async function addFree(){if(!free.name.trim())return;const{error}=await supabase.from('rental_request_lines').insert({request_id:id,line_type:'product',source_id:null,name_snapshot:free.name.trim(),quantity:+free.quantity,unit_price:+free.unit_price,is_free_line:true});if(error)setMsg(error.message);else{setFree({name:'',quantity:1,unit_price:0});load()}}

  function draftRevision(){const latest=revisions[0];const revision=latest?latest.revision+1:0;const quoteNumber=latest?.quote_number||`Offerte${new Date().getFullYear()}PREVIEW`;return{quote_number:quoteNumber,revision,filename:`${quoteNumber}_${String(revision).padStart(2,'0')}.pdf`,quote_date:new Date().toISOString().slice(0,10),valid_until:addDaysISO(new Date().toISOString().slice(0,10),settings.quote_validity_days||14),total_price:subtotal+(+req.delivery_price||0),deposit_amount:+settings.fixed_deposit||0,terms_snapshot:terms?{version_code:terms.version_code}:null}}
  async function makePdf(rev){return buildQuotePdf({revision:rev,request:req,lines:req.rental_request_lines,packages,products,company:settings})}
  async function preview(){try{const bytes=await makePdf(draftRevision());setPreviewBytes(bytes);const blob=new Blob([bytes],{type:'application/pdf'});window.open(URL.createObjectURL(blob),'_blank')}catch(e){setMsg(e.message||'Preview mislukt.')}}
  async function createRevision(){if(!terms)return setMsg('Activeer eerst algemene voorwaarden.');setBusy(true);const ident=await supabase.rpc('next_quote_identity',{p_request_id:id});if(ident.error){setBusy(false);return setMsg(ident.error.message)}const i=ident.data[0];const rev={quote_number:i.quote_number,revision:i.revision,filename:i.filename,quote_date:new Date().toISOString().slice(0,10),valid_until:addDaysISO(new Date().toISOString().slice(0,10),settings.quote_validity_days||14),total_price:subtotal+(+req.delivery_price||0),deposit_amount:+settings.fixed_deposit||0,terms_snapshot:{version_code:terms.version_code,effective_date:terms.effective_date,filename:terms.original_filename}};const payload={request_id:id,...rev,subtotal,delivery_price:+req.delivery_price||0,company_snapshot:{...settings},customer_snapshot:{first_name:req.first_name,last_name:req.last_name,email:req.email,address:req.address,vat_number:req.vat_number},lines_snapshot:req.rental_request_lines,package_details_snapshot:[],terms_version_id:terms.id,email_subject:settings.default_email_subject,email_body:settings.default_email_body,status:'ready'};const{error}=await supabase.from('quote_revisions').insert(payload);setBusy(false);if(error)return setMsg(error.message);setMsg(`${i.filename} aangemaakt.`);load()}
  async function downloadRevision(r){try{downloadPdf(await buildQuotePdf({revision:r,request:req,lines:r.lines_snapshot,packages,products,company:r.company_snapshot}),r.filename)}catch(e){setMsg(e.message)}}
  async function downloadTerms(){if(!terms)return;const{data,error}=await supabase.storage.from('terms').download(terms.storage_path);if(error)return setMsg(error.message);const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=terms.original_filename;a.click()}
  async function markSent(r){const{error}=await supabase.rpc('mark_quote_sent',{p_revision_id:r.id});setMsg(error?error.message:'Offerte als verzonden gemarkeerd. Semi-reservatie is actief.');if(!error)load()}
  async function markDeposit(){const amount=prompt('Ontvangen voorschotbedrag',String(settings.fixed_deposit||0));if(amount===null)return;const method=prompt('Betaalwijze','Overschrijving')||'';const reference=prompt('Referentie','')||'';const{error}=await supabase.rpc('mark_deposit_received',{p_request_id:id,p_amount:+amount,p_method:method,p_reference:reference,p_note:''});setMsg(error?error.message:'Voorschot als ontvangen gemarkeerd.');if(!error)load()}
  async function confirm(r){if(!req.deposit_received_at)return setMsg('Markeer eerst het voorschot als ontvangen.');const{error}=await supabase.rpc('confirm_quote_and_create_rental',{p_request_id:req.id,p_revision_id:r.id});setMsg(error?error.message:'Offerte bevestigd. Dossier staat nu onder Verhuur / events.');if(!error)load()}

  const color=availability.some(x=>x.availability_status==='red')?'red':availability.some(x=>x.availability_status==='orange')?'orange':'green';
  return <>
    <header className="workspace-head"><div><small>{req.request_number}</small><h1>Offertewerkruimte</h1><p>{req.first_name} {req.last_name} · {formatDateBE(req.rental_date)}</p></div><span className={'availability-chip '+color}>{color==='green'?'Voldoende beschikbaar':color==='orange'?'Risico door lopende offertes':'Onvoldoende beschikbaar'}</span></header>
    {msg&&<div className="banner">{msg}</div>}

    <section className="panel">
      <div className="section-head"><h2>Aanvraag</h2><button className="secondary" onClick={()=>setEditing(!editing)}>{editing?'Annuleer aanpassen':'Aanvraag aanpassen'}</button></div>
      {req.rental_request_lines.map((l,n)=><div className="commercial-line" key={l.id}><div className="commercial-main"><div><b>{l.name_snapshot}</b><small>{l.line_type==='package'?'Pakket':l.is_free_line?'Vrije lijn':'Product'}</small></div>{editing?<><input type="number" min=".01" value={l.quantity} onChange={e=>lineChange(n,'quantity',e.target.value)}/><input type="number" min="0" step=".01" value={l.unit_price} onChange={e=>lineChange(n,'unit_price',e.target.value)}/></>:<><span>{l.quantity} × EUR {(+l.unit_price).toFixed(2)}</span><b>EUR {(+l.quantity*+l.unit_price).toFixed(2)}</b></>}</div>{l.line_type==='package'&&<PackageBreakdown packageId={l.source_id} packages={packages} products={products}/>}</div>)}
      {editing&&<div className="edit-tools"><div><select value={newProduct} onChange={e=>setNewProduct(e.target.value)}><option value="">Kies bestaand product</option>{products.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><button onClick={addProduct}>Product toevoegen</button></div><div><input placeholder="Vrij product omschrijving" value={free.name} onChange={e=>setFree({...free,name:e.target.value})}/><input type="number" min=".01" value={free.quantity} onChange={e=>setFree({...free,quantity:e.target.value})}/><input type="number" min="0" step=".01" value={free.unit_price} onChange={e=>setFree({...free,unit_price:e.target.value})}/><button onClick={addFree}>Vrij product toevoegen</button></div><label>Mededeling op offerte<textarea rows="3" value={req.quote_message||''} onChange={e=>setReq({...req,quote_message:e.target.value})}/></label><button className="primary" disabled={busy} onClick={saveEdits}>Wijzigingen opslaan</button></div>}
      <div className="quote-total"><span>Subtotaal</span><b>EUR {subtotal.toFixed(2)}</b></div>
    </section>

    <section className="panel"><h2>Beschikbaarheid op {formatDateBE(req.rental_date)}</h2><div className="availability-legend"><span className="green">Groen: voldoende inclusief andere offertes</span><span className="orange">Oranje: risico door geldige offertes</span><span className="red">Rood: onvoldoende door vaste reservaties</span></div><table><thead><tr><th>Item</th><th>Nodig</th><th>Stock</th><th>Vast gereserveerd</th><th>Semi</th><th>Status</th></tr></thead><tbody>{availability.map(x=><tr key={x.item_id}><td>{x.item_name}</td><td>{x.required_quantity}</td><td>{x.total_stock}</td><td>{x.hard_reserved}</td><td>{x.semi_reserved}</td><td><span className={'availability-chip '+x.availability_status}>{x.availability_status==='green'?'Voldoende':x.availability_status==='orange'?'Risico':'Onvoldoende'}</span></td></tr>)}</tbody></table></section>

    <section className="panel customer-block"><h2>Klant- en verhuurgegevens</h2><div><Field n="Naam" v={`${req.first_name} ${req.last_name}`}/><Field n="E-mail" v={req.email}/><Field n="Telefoon" v={req.phone}/><Field n="Adres" v={req.address}/><Field n="Vereniging/bedrijf" v={req.association_company}/><Field n="BTW" v={req.vat_number}/><Field n="Datum verhuur" v={formatDateBE(req.rental_date)}/><Field n="Ophalen" v={formatDateBE(req.pickup_date)}/><Field n="Retour" v={formatDateBE(req.return_date)}/></div></section>

    <section className="panel quote-command"><div><h2>Offerte opmaken</h2><p>Preview maakt nog geen officiële revisie. Definitief maken creëert _00, _01, ...</p></div><div className="quote-command-buttons"><button className="secondary" onClick={preview}>Preview offerte</button><button className="primary" disabled={busy||color==='red'} onClick={createRevision}>{busy?'Bezig...':'Offerte definitief maken'}</button></div></section>

    <section className="panel"><div className="section-head"><h2>Offerteversies</h2><button className="secondary" onClick={markDeposit}>Markeer voorschot ontvangen</button></div>{revisions.length===0?<p>Nog geen officiële offerteversies.</p>:revisions.map(r=><div className="revision-row" key={r.id}><div><b>{r.filename}</b><small>{formatDateBE(r.quote_date)} · geldig tot {formatDateBE(r.valid_until)} · {r.status}</small></div><button onClick={()=>downloadRevision(r)}>PDF</button><button onClick={downloadTerms}>Voorwaarden</button><button onClick={()=>markSent(r)}>Offerte verstuurd</button><button onClick={()=>confirm(r)}>Offerte bevestigd</button></div>)}</section>
  </>;
}
function PackageBreakdown({packageId,packages,products}){const p=packages.find(x=>x.id===packageId);return <div className="package-breakdown"><b>Inbegrepen producten</b>{(p?.package_products||[]).map(x=><div key={x.product_id}>{x.quantity} × {products.find(q=>q.id===x.product_id)?.name||'Product'}</div>)}</div>}
function Field({n,v}){return <div><b>{n}</b><span>{v||'—'}</span></div>}
