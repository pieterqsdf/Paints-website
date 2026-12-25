import{Link}from'react-router-dom';
const choices=[
 ['01','Ik kies een standaard pakket','Bekijk onze vaste pakketten en kies daarna eventuele aanbevolen extraâ€™s.','/standaard'],
 ['02','Ik stel zelf een pakket samen','Kies sets, munitie, lucht en field-materiaal met automatische aanbevelingen.','/zelf-samenstellen'],
 ['03','Ik vraag een evenement aan','Voor grotere groepen of een voorstel op maat.','/evenement']
];
export default function PublicHome(){return <main><section className="hero"><div><small>KLAAR VOOR ACTIE?</small><h1>Jouw paintballdag.<br/><em>Goed uitgerust.</em></h1><p>Huur betrouwbaar paintballmateriaal voor je eigen terrein, groep of evenement.</p><a href="#keuze" className="primary">Start je aanvraag</a></div><div className="hero-badge">GEAR<br/>UP</div></section><section id="keuze" className="choices"><small>KIES JOUW FORMULE</small><h2>Hoe wil je starten?</h2><div>{choices.map(c=><Link to={c[3]} className="choice-link" key={c[0]}><article><i>{c[0]}</i><h3>{c[1]}</h3><p>{c[2]}</p><b>Start aanvraag â†’</b></article></Link>)}</div></section><section className="catalog-cta"><div><small>MATERIAAL</small><h2>Bekijk alle producten</h2><p>Ontdek paintballsets, munitie, luchtvoorziening en field-materiaal.</p></div><Link className="primary" to="/producten">Bekijk producten</Link></section></main>}
