import { AUDIENCES } from '../lib/paintballIntelligence';
export default function AudienceTabs({ value, onChange }) {
  return <div className="audience-tabs" role="tablist" aria-label="Type paintball">{AUDIENCES.map((item) => <button key={item.value} type="button" role="tab" aria-selected={value === item.value} className={value === item.value ? 'active' : ''} onClick={() => onChange(item.value)}>{item.label}</button>)}</div>;
}
