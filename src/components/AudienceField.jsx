import { AUDIENCES } from '../lib/paintballIntelligence';
export default function AudienceField({ value, onChange, label = 'Categorie' }) {
  return <label className="form-field"><span>{label}</span><select value={value || 'paintball_volwassenen'} onChange={(e) => onChange(e.target.value)}>{AUDIENCES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>;
}
