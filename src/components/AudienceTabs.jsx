import {AUDIENCES} from '../lib/paintballIntelligence';
export default function AudienceTabs({value,onChange}){return <div className="audience-tabs" role="tablist" aria-label="Type paintball">{AUDIENCES.map(a=><button type="button" role="tab" aria-selected={value===a.value} className={value===a.value?'active':''} key={a.value} onClick={()=>onChange(a.value)}>{a.label}</button>)}</div>}
