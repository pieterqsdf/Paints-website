import React,{createContext,useContext,useEffect,useMemo,useState}from'react';
const C=createContext();
export function CartProvider({children}){const[lines,setLines]=useState(()=>{try{return JSON.parse(localStorage.getItem('fieldops-cart')||'[]')}catch{return[]}});useEffect(()=>localStorage.setItem('fieldops-cart',JSON.stringify(lines)),[lines]);
 function addLine(line){setLines(v=>{const key=line.key||`${line.type}-${line.id}`;const i=v.findIndex(x=>x.key===key);const normalized={...line,key,quantity:+line.quantity||1};return i<0?[...v,normalized]:v.map((x,n)=>n===i?{...x,quantity:x.quantity+normalized.quantity}:x)})}
 function setQuantity(key,q){setLines(v=>q<=0?v.filter(x=>x.key!==key):v.map(x=>x.key===key?{...x,quantity:+q}:x))}function remove(key){setLines(v=>v.filter(x=>x.key!==key))}function clear(){setLines([])}
 const count=lines.reduce((s,x)=>s+x.quantity,0);const total=useMemo(()=>lines.reduce((s,x)=>s+x.quantity*(+x.unit_price||0),0),[lines]);return <C.Provider value={{lines,count,total,addLine,setQuantity,remove,clear}}>{children}</C.Provider>}
export const useCart=()=>useContext(C);
