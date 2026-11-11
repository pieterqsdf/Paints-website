import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import AudienceTabs from '../components/AudienceTabs';
import PackageGrid from '../components/PackageGrid';
export default function PackagesPage() {
 const [audience,setAudience]=useState('paintball_volwassenen'); const [packages,setPackages]=useState([]); const [loading,setLoading]=useState(true);
 useEffect(()=>{(async()=>{setLoading(true);const {data,error}=await supabase.from('packages').select('*').eq('is_public',true).order('sort_order');if(error) console.error(error); else setPackages(data||[]);setLoading(false);})();},[]);
 const filtered=useMemo(()=>packages.filter(p=>p.audience===audience),[packages,audience]);
 return <main className="page-shell"><header className="page-header"><p className="eyebrow">Pakketten</p><h1>Kies het juiste paintballpakket</h1><p>Selecteer eerst of het pakket bedoeld is voor volwassenen of kinderen.</p></header><AudienceTabs value={audience} onChange={setAudience}/>{loading?<p>Pakketten laden...</p>:<PackageGrid packages={filtered}/>}</main>;
}
