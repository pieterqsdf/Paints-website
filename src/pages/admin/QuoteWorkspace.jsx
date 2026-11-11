import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useStore } from '../../lib/store';
import { addDaysISO, formatDateBE } from '../../lib/date';
import { buildQuotePdf, downloadPdf } from '../../lib/quotePdf';
import '../../v8.css';

export default function QuoteWorkspace() {
  const { id } = useParams();
  const { packages, products } = useStore();
  const [request, setRequest] = useState(null);
  const [settings, setSettings] = useState(null);
  const [terms, setTerms] = useState(null);
  const [revisions, setRevisions] = useState([]);
  const [msg, setMsg] = useState('');

  async function load() {
    const [a, b, c, d] = await Promise.all([
      supabase.from('rental_requests').select('*,rental_request_lines(*)').eq('id', id).single(),
      supabase.from('company_settings').select('*').eq('id', 1).single(),
      supabase.from('terms_versions').select('*').eq('is_active', true).maybeSingle(),
      supabase.from('quote_revisions').select('*').eq('request_id', id).order('revision', { ascending: false })
    ]);

    if (a.error) setMsg(a.error.message);
    else setRequest(a.data);
    if (b.error) setMsg(b.error.message);
    else setSettings(b.data);
    if (c.error) setMsg(c.error.message);
    else setTerms(c.data);
    if (d.error) setMsg(d.error.message);
    else setRevisions(d.data || []);
  }

  useEffect(() => { load(); }, [id]);

  const total = useMemo(
    () => request ? (+request.subtotal || 0) + (+request.delivery_price || 0) : 0,
    [request]
  );

  if (!request || !settings) return <div className="panel">{msg || 'Laden...'}</div>;

  async function createRevision() {
    if (!terms) return setMsg('Activeer eerst algemene voorwaarden.');

    const ident = await supabase.rpc('next_quote_identity', { p_request_id: id });
    if (ident.error) return setMsg(ident.error.message);

    const i = ident.data[0];
    const valid = addDaysISO(new Date().toISOString().slice(0, 10), settings.quote_validity_days || 14);

    const data = {
      request_id: id,
      quote_number: i.quote_number,
      revision: i.revision,
      filename: i.filename,
      valid_until: valid,
      subtotal: +request.subtotal || 0,
      delivery_price: +request.delivery_price || 0,
      total_price: total,
      deposit_amount: +settings.fixed_deposit || 0,
      company_snapshot: { ...settings },
      customer_snapshot: {
        first_name: request.first_name,
        last_name: request.last_name,
        email: request.email,
        address: request.address,
        vat_number: request.vat_number
      },
      lines_snapshot: request.rental_request_lines,
      package_details_snapshot: [],
      terms_version_id: terms.id,
      terms_snapshot: {
        version_code: terms.version_code,
        effective_date: terms.effective_date,
        filename: terms.original_filename
      },
      email_subject: settings.default_email_subject,
      email_body: settings.default_email_body
    };

    const ins = await supabase.from('quote_revisions').insert(data).select().single();
    if (ins.error) return setMsg(ins.error.message);
    setMsg('Offerteversie aangemaakt.');
    load();
  }

  async function downloadRevisionPdf(rev) {
    try {
      const bytes = await buildQuotePdf({
        revision: rev,
        request,
        lines: rev.lines_snapshot,
        packages,
        products,
        company: rev.company_snapshot
      });
      downloadPdf(bytes, rev.filename);
    } catch (e) {
      setMsg(e.message || 'PDF genereren mislukt.');
    }
  }

  async function downloadTerms() {
    if (!terms) return setMsg('Geen actieve algemene voorwaarden.');
    const { data, error } = await supabase.storage.from('terms').download(terms.storage_path);
    if (error) return setMsg(error.message);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(data);
    a.download = terms.original_filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  async function markSent(rev) {
    const { error } = await supabase.rpc('mark_quote_sent', { p_revision_id: rev.id });
    setMsg(error ? error.message : 'Gemarkeerd als verstuurd en semi-gereserveerd.');
    if (!error) load();
  }

  async function markDeposit() {
    const amount = prompt('Ontvangen voorschotbedrag', String(settings.fixed_deposit || 0));
    if (amount === null) return;
    const method = prompt('Betaalwijze', 'Overschrijving') || '';
    const reference = prompt('Referentie', '') || '';
    const { error } = await supabase.rpc('mark_deposit_received', {
      p_request_id: id,
      p_amount: +amount,
      p_method: method,
      p_reference: reference,
      p_note: ''
    });
    setMsg(error ? error.message : 'Voorschot ontvangen; materiaal gereserveerd.');
    if (!error) load();
  }

  return <>
    <header className="workspace-head">
      <div>
        <small>{request.request_number}</small>
        <h1>Offertewerkruimte</h1>
        <p>{request.first_name} {request.last_name} · verhuur {formatDateBE(request.rental_date)}</p>
      </div>
      <span className="status">{request.quote_status}</span>
    </header>

    {msg && <div className="banner">{msg}</div>}

    <div className="workspace-grid">
      <section className="panel">
        <h2>Aanvraag</h2>
        <p>Ophalen: {formatDateBE(request.pickup_date)} · Retour: {formatDateBE(request.return_date)}</p>
        <table>
          <thead><tr><th>Omschrijving</th><th>Aantal</th><th>Prijs</th><th>Totaal</th></tr></thead>
          <tbody>{request.rental_request_lines.map(x => <tr key={x.id}>
            <td>{x.name_snapshot}</td>
            <td>{x.quantity}</td>
            <td>EUR {(+x.unit_price).toFixed(2)}</td>
            <td>EUR {(+x.line_total).toFixed(2)}</td>
          </tr>)}</tbody>
        </table>
        <div className="quote-total"><span>Totaal</span><b>EUR {total.toFixed(2)}</b></div>
        <button className="primary" onClick={createRevision}>Nieuwe offerteversie aanmaken</button>
      </section>

      <aside className="panel">
        <h2>Instellingen</h2>
        <p>Geldigheid: {settings.quote_validity_days} dagen</p>
        <p>Vast voorschot: EUR {(+settings.fixed_deposit).toFixed(2)}</p>
        <p>Voorwaarden: {terms?.version_code || 'Geen actieve versie'}</p>
        {terms && <button className="secondary" onClick={downloadTerms}>Download voorwaarden</button>}
        <button className="secondary block-button" onClick={markDeposit}>Markeer voorschot ontvangen</button>
      </aside>
    </div>

    <section className="panel revision-list">
      <h2>Offerteversies</h2>
      {revisions.length === 0 ? <p>Nog geen versies.</p> : revisions.map(x => <div className="revision-row" key={x.id}>
        <div><b>{x.filename}</b><small>{formatDateBE(x.quote_date)} · geldig tot {formatDateBE(x.valid_until)}</small></div>
        <span>{x.status}</span>
        <button onClick={() => downloadRevisionPdf(x)}>Download PDF</button>
        <button onClick={downloadTerms}>Voorwaarden</button>
        <button onClick={() => markSent(x)}>Markeer verzonden</button>
      </div>)}
    </section>
  </>;
}
