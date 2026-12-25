import { useState } from 'react';
import { useStore } from '../../lib/store';
import { Head } from './Items';

const empty = {
  name: '', sku: '', unit_price: 0, active: true, show_public: true,
  public_category: 'sets', short_description: '', long_description: '',
  image_small_url: '', image_large_url: '', sort_order: 100,
  paintballs_per_unit: 0, included_air_shots: 0, extra_air_shots: 0
};
const categories = [
  ['sets','Paintballsets'], ['ammo','Munitie'], ['air','Lucht'], ['field','Field']
];

export default function Products() {
  const { products, items, saveProduct, deleteProduct, saveComposition } = useStore();
  const [edit, setEdit] = useState(null);
  const [msg, setMsg] = useState('');

  async function save(product, parts) {
    setMsg('');
    try {
      const saved = await saveProduct(product);
      await saveComposition('product_items', 'product_id', saved.id,
        parts.map(x => ({ item_id: x.item_id, quantity: +x.quantity }))
      );
      setEdit(null);
      setMsg('Product opgeslagen.');
    } catch (e) {
      setMsg(e.message || 'Opslaan mislukt.');
      throw e;
    }
  }

  return <>
    <Head title="Producten" text="Beheer catalogus, productinformatie, afbeeldingen, samenstelling en intelligente capaciteitswaarden." action={() => setEdit({ product: { ...empty }, parts: [] })} />
    {msg && <div className={msg.includes('opgeslagen') ? 'banner' : 'banner error'}>{msg}</div>}
    <div className="cards">
      {products.map(p => <article className="entity" key={p.id}>
        {p.image_small_url && <img className="admin-product-image" src={p.image_small_url} alt="" />}
        <div>
          <small>{p.sku} Â· {categories.find(c => c[0] === p.public_category)?.[1] || 'Geen categorie'}</small>
          <h2>{p.name}</h2>
          <p>{p.short_description || p.description || 'Geen korte omschrijving.'}</p>
        </div>
        <ul>{(p.product_items || []).map(pi => <li key={pi.item_id}>{pi.quantity} Ã— {items.find(i => i.id === pi.item_id)?.name || 'Item'}</li>)}</ul>
        <footer><b>â‚¬ {(+p.unit_price).toFixed(2)}</b><span><button className="link" onClick={() => setEdit({product:{...p}, parts:[...(p.product_items||[])]})}>Bewerk</button><button className="danger-link" onClick={() => deleteProduct(p.id)}>Wis</button></span></footer>
      </article>)}
    </div>
    {edit && <ProductForm state={edit} items={items} close={() => setEdit(null)} save={save} />}
  </>;
}

function ProductForm({ state, items, close, save }) {
  const [p, setP] = useState({ ...empty, ...state.product });
  const [parts, setParts] = useState(state.parts);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const field = (name, value) => setP(v => ({ ...v, [name]: value }));

  async function submit(e) {
    e.preventDefault();
    if (!parts.length) { setErr('Voeg minstens Ã©Ã©n item toe aan het product.'); return; }
    setBusy(true); setErr('');
    try { await save(p, parts); } catch(e) { setErr(e.message || 'Opslaan mislukt.'); }
    finally { setBusy(false); }
  }

  return <div className="modal"><form onSubmit={submit}>
    <h2>{p.id ? 'Product bewerken' : 'Nieuw product'}</h2>
    {err && <div className="form-error">{err}</div>}

    <h3>Basisgegevens</h3>
    <div className="two">
      <label>Naam<input required value={p.name} onChange={e => field('name', e.target.value)} /></label>
      <label>SKU<input required value={p.sku} onChange={e => field('sku', e.target.value)} /></label>
    </div>
    <div className="three">
      <label>Categorie<select value={p.public_category || 'sets'} onChange={e => field('public_category',e.target.value)}>{categories.map(c => <option value={c[0]} key={c[0]}>{c[1]}</option>)}</select></label>
      <label>Prijs (â‚¬)<input type="number" min="0" step=".01" value={p.unit_price} onChange={e => field('unit_price', +e.target.value)} /></label>
      <label>Sorteervolgorde<input type="number" value={p.sort_order ?? 100} onChange={e => field('sort_order', +e.target.value)} /></label>
    </div>
    <div className="checkbox-row"><label><input type="checkbox" checked={p.active !== false} onChange={e=>field('active',e.target.checked)}/> Actief</label><label><input type="checkbox" checked={p.show_public !== false} onChange={e=>field('show_public',e.target.checked)}/> Toon publiek</label></div>

    <h3>Publieke productinformatie</h3>
    <label>Korte omschrijving<textarea rows="2" maxLength="240" value={p.short_description || ''} onChange={e => field('short_description', e.target.value)} placeholder="Korte tekst voor producttegel" /></label>
    <label>Uitgebreide omschrijving<textarea rows="6" value={p.long_description || ''} onChange={e => field('long_description', e.target.value)} placeholder="Volledige informatie op productdetailpagina" /></label>
    <div className="two">
      <label>Kleine afbeelding URL<input type="url" value={p.image_small_url || ''} onChange={e => field('image_small_url', e.target.value)} placeholder="https://..." /></label>
      <label>Grote afbeelding URL<input type="url" value={p.image_large_url || ''} onChange={e => field('image_large_url', e.target.value)} placeholder="https://..." /></label>
    </div>
    {(p.image_small_url || p.image_large_url) && <div className="image-preview-row">{p.image_small_url && <img src={p.image_small_url} alt="Voorbeeld klein"/>}{p.image_large_url && <img src={p.image_large_url} alt="Voorbeeld groot"/>}</div>}

    <h3>Intelligentie</h3>
    <p className="muted">Vul alleen waarden in die voor dit product relevant zijn. De rest blijft 0.</p>
    <div className="three">
      <label>Paintballs per product<input type="number" min="0" value={p.paintballs_per_unit || 0} onChange={e => field('paintballs_per_unit', +e.target.value)} /><small>Voorbeeld: doos paint = 2000</small></label>
      <label>Basis shots/lucht<input type="number" min="0" value={p.included_air_shots || 0} onChange={e => field('included_air_shots', +e.target.value)} /><small>Voorbeeld: paintballset = 400</small></label>
      <label>Extra shots/lucht<input type="number" min="0" value={p.extra_air_shots || 0} onChange={e => field('extra_air_shots', +e.target.value)} /><small>Voorbeeld: vulstation = 8000</small></label>
    </div>

    <h3>Samenstelling uit items</h3>
    {parts.map((x,n) => <div className="rule-row" key={n}>
      <select required value={x.item_id} onChange={e => setParts(parts.map((v,i)=>i===n?{...v,item_id:e.target.value}:v))}>
        <option value="">Kies item</option>{items.map(i => <option value={i.id} key={i.id}>{i.name}</option>)}
      </select>
      <input required type="number" min=".01" step=".01" value={x.quantity} onChange={e => setParts(parts.map((v,i)=>i===n?{...v,quantity:e.target.value}:v))}/>
      <button type="button" onClick={() => setParts(parts.filter((_,i)=>i!==n))}>Ã—</button>
    </div>)}
    <button type="button" className="secondary" onClick={() => setParts([...parts,{item_id:items[0]?.id||'',quantity:1}])}>+ Item toevoegen</button>

    <div className="actions"><button type="button" onClick={close}>Annuleer</button><button className="primary" disabled={busy}>{busy?'Opslaanâ€¦':'Opslaan'}</button></div>
  </form></div>;
}
