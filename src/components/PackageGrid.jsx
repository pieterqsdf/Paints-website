import { Link } from 'react-router-dom';
export default function PackageGrid({ packages = [] }) {
  if (!packages.length) return <div className="empty-state">Er zijn momenteel geen pakketten beschikbaar in deze categorie.</div>;
  return <div className="package-grid">{packages.map((pack) => <article className="package-tile" key={pack.id}>{pack.small_image_url ? <img src={pack.small_image_url} alt={pack.name} /> : <div className="tile-placeholder">Paintballpakket</div>}<div className="package-tile-body"><span className="audience-label">{pack.audience === 'paintball_kinderen' ? 'Paintball kinderen' : 'Paintball volwassenen'}</span><h3>{pack.name}</h3>{pack.short_description && <p>{pack.short_description}</p>}{pack.price != null && <strong>Vanaf â‚¬ {Number(pack.price).toFixed(2).replace('.', ',')}</strong>}<Link className="button" to={`/pakketten/${pack.id}`}>Bekijk pakket</Link></div></article>)}</div>;
}
