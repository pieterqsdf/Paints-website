import {AUDIENCES} from '../lib/paintballIntelligence';
export default function AudienceField({value,onChange,label='Doelgroep'}){return <label>{label}<select value={value||'paintball_volwassenen'} onChange={e=>onChange(e.target.value)}>{AUDIENCES.map(a=><option value={a.value} key={a.value}>{a.label}</option>)}</select></label>}
