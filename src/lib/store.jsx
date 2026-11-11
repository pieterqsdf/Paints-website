import React,{createContext,useContext,useEffect,useState}from'react';
import{supabase,configured}from'./supabase';
import{demoItems,demoProducts,demoPackages,demoRules}from'./demo';
const C=createContext();const clone=x=>JSON.parse(JSON.stringify(x));
export function StoreProvider({children}){
 const[items,setItems]=useState(clone(demoItems));const[products,setProducts]=useState(clone(demoProducts));
 const[packages,setPackages]=useState(clone(demoPackages));const[rules,setRules]=useState(clone(demoRules));
 const[loading,setLoading]=useState(configured);const[error,setError]=useState('');
 async function load(){if(!configured){setLoading(false);return}setLoading(true);setError('');try{
  const[a,b,c,d]=await Promise.all([
   supabase.from('items').select('*').order('name'),
   supabase.from('products').select('*,product_items(*)').order('sort_order').order('name'),
   supabase.from('packages').select('*,package_products(*),package_suggestions(*)').order('sort_order').order('name'),
   supabase.from('dependency_rules').select('*,dependency_rule_tiers(*)').order('name')]);
  for(const x of[a,b,c,d])if(x.error)throw x.error;setItems(a.data);setProducts(b.data);setPackages(c.data);setRules(d.data)
 }catch(e){setError(e.message)}finally{setLoading(false)}}
 useEffect(()=>{load()},[]);
 async function upsert(table,row,setter){const clean={...row};delete clean.product_items;delete clean.package_products;delete clean.package_suggestions;delete clean.dependency_rule_tiers;
  if(!configured){const id=clean.id||crypto.randomUUID();setter(v=>{const i=v.findIndex(x=>x.id===id);const old=i>=0?v[i]:{};const n={...old,...clean,id};return i<0?[...v,n]:v.map(x=>x.id===id?n:x)});return{id}}
  const{data,error}=await supabase.from(table).upsert(clean).select().single();if(error)throw error;await load();return data}
 async function remove(table,id,setter){if(!confirm('Zeker verwijderen?'))return;if(!configured){setter(v=>v.filter(x=>x.id!==id));return}const{error}=await supabase.from(table).delete().eq('id',id);if(error)throw error;await load()}
 async function replaceRows(table,parentKey,parentId,rows){if(!configured){
   if(table==='product_items')setProducts(v=>v.map(x=>x.id===parentId?{...x,product_items:rows}:x));
   if(table==='package_products')setPackages(v=>v.map(x=>x.id===parentId?{...x,package_products:rows}:x));
   if(table==='package_suggestions')setPackages(v=>v.map(x=>x.id===parentId?{...x,package_suggestions:rows}:x));return}
  const del=await supabase.from(table).delete().eq(parentKey,parentId);if(del.error)throw del.error;
  if(rows.length){const{error}=await supabase.from(table).insert(rows.map(x=>({...x,[parentKey]:parentId})));if(error)throw error}await load()}
 async function savePackageComplete(pack,included,suggestions){const saved=await upsert('packages',pack,setPackages);
  await replaceRows('package_products','package_id',saved.id,included.map(x=>({product_id:x.product_id,quantity:+x.quantity})));
  await replaceRows('package_suggestions','package_id',saved.id,suggestions.map((x,i)=>({product_id:x.product_id,suggested_quantity:+x.suggested_quantity,sort_order:+(x.sort_order??(i+1)*10),preselected:Boolean(x.preselected)})));
  await load();return saved}
 async function saveRule(rule,tiers){if(!configured){const id=rule.id||crypto.randomUUID();setRules(v=>{const n={...rule,id,dependency_rule_tiers:tiers.map(t=>({...t,id:t.id||crypto.randomUUID()}))};return v.some(x=>x.id===id)?v.map(x=>x.id===id?n:x):[...v,n]});return}
  const saved=await upsert('dependency_rules',rule,setRules);await supabase.from('dependency_rule_tiers').delete().eq('rule_id',saved.id);if(tiers.length){const{error}=await supabase.from('dependency_rule_tiers').insert(tiers.map(t=>({rule_id:saved.id,min_quantity:+t.min_quantity,max_quantity:+t.max_quantity,output_quantity:+t.output_quantity})));if(error)throw error}await load()}
 const value={configured,loading,error,items,products,packages,rules,load,
  saveItem:r=>upsert('items',r,setItems),deleteItem:id=>remove('items',id,setItems),
  saveProduct:r=>upsert('products',r,setProducts),deleteProduct:id=>remove('products',id,setProducts),
  savePackage:r=>upsert('packages',r,setPackages),savePackageComplete,deletePackage:id=>remove('packages',id,setPackages),
  saveRule,deleteRule:id=>remove('dependency_rules',id,setRules),saveComposition:replaceRows};
 return <C.Provider value={value}>{children}</C.Provider>}
export const useStore=()=>useContext(C);
