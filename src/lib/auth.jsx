import React,{createContext,useContext,useEffect,useState}from'react';import{supabase,configured}from'./supabase';
const AuthContext=createContext(null);
export function AuthProvider({children}){const[session,setSession]=useState(null);const[profile,setProfile]=useState(null);const[loading,setLoading]=useState(configured);const[error,setError]=useState('');
async function refresh(nextSession){setSession(nextSession);setProfile(null);if(!nextSession){setLoading(false);return}const{data,error}=await supabase.from('profiles').select('id,full_name,role').eq('id',nextSession.user.id).maybeSingle();if(error)setError(error.message);else setProfile(data);setLoading(false)}
useEffect(()=>{if(!configured){setLoading(false);return}supabase.auth.getSession().then(({data})=>refresh(data.session));const{data:{subscription}}=supabase.auth.onAuthStateChange((_e,s)=>refresh(s));return()=>subscription.unsubscribe()},[]);
async function signIn(email,password){setError('');const{error}=await supabase.auth.signInWithPassword({email,password});if(error){setError(error.message);throw error}}
async function signOut(){await supabase.auth.signOut()}
return <AuthContext.Provider value={{configured,session,profile,isAdmin:profile?.role==='admin',loading,error,signIn,signOut}}>{children}</AuthContext.Provider>}
export const useAuth=()=>useContext(AuthContext);
