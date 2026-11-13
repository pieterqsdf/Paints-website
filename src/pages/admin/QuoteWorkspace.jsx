import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useStore } from '../../lib/store';
import { formatDateBE } from '../../lib/date';
import '../../v9.css';

export default function QuoteWorkspace() {
  const { id } = useParams();
  const { products, packages } = useStore();
  const [req, setReq] = useState(null);
  const [revisions, setRevisions] = useState([]);
  const [availability, setAvailability] = useState([]);
  const [editing, setEditing] = useState(false);
  const [msg, setMsg] = useState('');
  const [newProduct, setNewProduct] = useState('');
  const [free, setFree] = useState({ name: '', quantity: 1, unit_price: 0 });

  async function load() {
    setMsg('');

    // Deliberately separate request and revision queries.
    // rental_requests now has two relationships with quote_revisions:
    // 1) quote_revisions.request_id -> rental_requests.id
    // 2) rental_requests.confirmed_quote_revision_id -> quote_revisions.id
    // A nested select without an explicit FK is therefore ambiguous in PostgREST.
    const [requestResult, revisionResult, availabilityResult] = await Promise.all([
      supabase
        .from('rental_requests')
        .select('*,rental_request_lines(*)')
        .eq('id', id)
        .single(),
      supabase
        .from('quote_revisions')
        .select('*')
        .eq('request_id', id)
        .order('revision', { ascending: false }),
      supabase.rpc('request_availability', { p_request_id: id })
    ]);

    if (requestResult.error) setMsg(requestResult.error.message);
    else setReq(requestResult.data);

    if (revisionResult.error) setMsg(revisionResult.error.message);
    else setRevisions(revisionResult.data || []);

    if (availabilityResult.error) setMsg(availabilityResult.error.message);
    else setAvailability(availabilityResult.data || []);
  }

  useEffect(() => { load(); }, [id]);

  const subtotal = useMemo(
    () => req ? (req.rental_request_lines || []).reduce((s, x) => s + (+x.quantity * +x.unit_price), 0) : 0,
    [req]
  );

  if (!req) return <div className="panel">{msg || 'Laden...'}</div>;

  const lineChange = (n, k, v) => setReq(x => ({
    ...x,
    rental_request_lines: x.rental_request_lines.map((l, i) => i === n ? { ...l, [k]: v } : l)
  }));

  async function save() {
    for (const l of req.rental_request_lines) {
      const { error } = await supabase
        .from('rental_request_lines')
        .update({
          quantity: +l.quantity,
          unit_price: +l.unit_price,
          customer_visible_note: l.customer_visible_note || null
        })
        .eq('id', l.id);
      if (error) return setMsg(error.message);
    }

    const { error } = await supabase
      .from('rental_requests')
      .update({ subtotal, quote_message: req.quote_message || null })
      .eq('id', id);

    if (error) return setMsg(error.message);
    setEditing(false);
    setMsg('Aanvraag aangepast.');
    load();
  }

  async function addProduct() {
    const p = products.find(x => x.id === newProduct);
    if (!p) return;
    const { error } = await supabase.from('rental_request_lines').insert({
      request_id: id,
      line_type: 'product',
      source_id: p.id,
      name_snapshot: p.name,
      quantity: 1,
      unit_price: p.unit_price
    });
    if (error) setMsg(error.message);
    else { setNewProduct(''); load(); }
  }

  async function addFree() {
    if (!free.name.trim()) return;
    const { error } = await supabase.from('rental_request_lines').insert({
      request_id: id,
      line_type: 'product',
      source_id: null,
      name_snapshot: free.name.trim(),
      quantity: +free.quantity,
      unit_price: +free.unit_price,
      is_free_line: true
    });
    if (error) setMsg(error.message);
    else { setFree({ name: '', quantity: 1, unit_price: 0 }); load(); }
  }

  const color = availability.some(x => x.availability_status === 'red')
    ? 'red'
    : availability.some(x => x.availability_status === 'orange') ? 'orange' : 'green';

  return <>
    <header className="workspace-head">
      <div>
        <small>{req.request_number}</small>
        <h1>Offertewerkruimte</h1>
        <p>{req.first_name} {req.last_name} · {formatDateBE(req.rental_date)}</p>
      </div>
      <span className={'availability-chip ' + color}>
        {color === 'green' ? 'Voldoende beschikbaar' : color === 'orange' ? 'Risico door lopende offertes' : 'Onvoldoende beschikbaar'}
      </span>
    </header>

    {msg && <div className="banner">{msg}</div>}

    <section className="panel">
      <div className="section-head">
        <h2>Aanvraag</h2>
        <button className="secondary" onClick={() => setEditing(!editing)}>
          {editing ? 'Annuleer aanpassen' : 'Aanvraag aanpassen'}
        </button>
      </div>

      {req.rental_request_lines.map((l, n) => <div className="commercial-line" key={l.id}>
        <div className="commercial-main">
          <div>
            <b>{l.name_snapshot}</b>
            <small>{l.line_type === 'package' ? 'Pakket' : l.is_free_line ? 'Vrije lijn' : 'Product'}</small>
          </div>
          {editing ? <>
            <input type="number" min=".01" value={l.quantity} onChange={e => lineChange(n, 'quantity', e.target.value)} />
            <input type="number" min="0" step=".01" value={l.unit_price} onChange={e => lineChange(n, 'unit_price', e.target.value)} />
          </> : <>
            <span>{l.quantity} × EUR {(+l.unit_price).toFixed(2)}</span>
            <b>EUR {(+l.quantity * +l.unit_price).toFixed(2)}</b>
          </>}
        </div>
        {l.line_type === 'package' && <PackageBreakdown packageId={l.source_id} packages={packages} products={products} />}
      </div>)}

      {editing && <div className="edit-tools">
        <div>
          <select value={newProduct} onChange={e => setNewProduct(e.target.value)}>
            <option value="">Kies bestaand product</option>
            {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <button onClick={addProduct}>Product toevoegen</button>
        </div>
        <div>
          <input placeholder="Vrij product omschrijving" value={free.name} onChange={e => setFree({ ...free, name: e.target.value })} />
          <input type="number" min=".01" value={free.quantity} onChange={e => setFree({ ...free, quantity: e.target.value })} />
          <input type="number" min="0" step=".01" value={free.unit_price} onChange={e => setFree({ ...free, unit_price: e.target.value })} />
          <button onClick={addFree}>Vrij product toevoegen</button>
        </div>
        <label>Mededeling op offerte
          <textarea rows="3" value={req.quote_message || ''} onChange={e => setReq({ ...req, quote_message: e.target.value })} />
        </label>
        <button className="primary" onClick={save}>Wijzigingen opslaan</button>
      </div>}

      <div className="quote-total"><span>Subtotaal</span><b>EUR {subtotal.toFixed(2)}</b></div>
    </section>

    <section className="panel">
      <h2>Beschikbaarheid op {formatDateBE(req.rental_date)}</h2>
      <div className="availability-legend">
        <span className="green">Groen: voldoende inclusief andere offertes</span>
        <span className="orange">Oranje: risico door geldige offertes</span>
        <span className="red">Rood: onvoldoende door vaste reservaties</span>
      </div>
      <table>
        <thead><tr><th>Item</th><th>Nodig</th><th>Stock</th><th>Vast gereserveerd</th><th>Semi</th><th>Status</th></tr></thead>
        <tbody>{availability.map(x => <tr key={x.item_id}>
          <td>{x.item_name}</td><td>{x.required_quantity}</td><td>{x.total_stock}</td><td>{x.hard_reserved}</td><td>{x.semi_reserved}</td>
          <td><span className={'availability-chip ' + x.availability_status}>{x.availability_status === 'green' ? 'Voldoende' : x.availability_status === 'orange' ? 'Risico' : 'Onvoldoende'}</span></td>
        </tr>)}</tbody>
      </table>
    </section>

    <section className="panel customer-block">
      <h2>Klant- en verhuurgegevens</h2>
      <div>
        <Field n="Naam" v={`${req.first_name} ${req.last_name}`} />
        <Field n="E-mail" v={req.email} />
        <Field n="Telefoon" v={req.phone} />
        <Field n="Adres" v={req.address} />
        <Field n="Vereniging/bedrijf" v={req.association_company} />
        <Field n="BTW" v={req.vat_number} />
        <Field n="Datum verhuur" v={formatDateBE(req.rental_date)} />
        <Field n="Ophalen" v={formatDateBE(req.pickup_date)} />
        <Field n="Retour" v={formatDateBE(req.return_date)} />
      </div>
    </section>

    <QuoteActions req={req} revisions={revisions} reload={load} setMsg={setMsg} />
  </>;
}

function PackageBreakdown({ packageId, packages, products }) {
  const p = packages.find(x => x.id === packageId);
  return <div className="package-breakdown">
    <b>Inbegrepen producten</b>
    {(p?.package_products || []).map(x => <div key={x.product_id}>{x.quantity} × {products.find(q => q.id === x.product_id)?.name || 'Product'}</div>)}
  </div>;
}
function Field({ n, v }) { return <div><b>{n}</b><span>{v || '—'}</span></div>; }
function QuoteActions({ req, revisions, reload, setMsg }) {
  async function confirm(rev) {
    if (!req.deposit_received_at) return setMsg('Markeer eerst het voorschot als ontvangen.');
    const { error } = await supabase.rpc('confirm_quote_and_create_rental', { p_request_id: req.id, p_revision_id: rev.id });
    setMsg(error ? error.message : 'Offerte bevestigd en verhuisd naar Verhuur / events.');
    if (!error) reload();
  }
  return <section className="panel">
    <h2>Offerteversies</h2>
    {revisions.length === 0 ? <p>Er zijn nog geen offerteversies.</p> : revisions.map(r => <div className="revision-row" key={r.id}>
      <div><b>{r.filename}</b><small>{r.status}</small></div>
      <button onClick={() => confirm(r)}>Offerte bevestigd</button>
    </div>)}
  </section>;
}
