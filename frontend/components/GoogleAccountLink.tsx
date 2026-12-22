'use client';
import {useState} from 'react';
import {useRemoteData} from '@/lib/useRemoteData';
import {getToken} from '@/lib/auth';
const API=process.env.NEXT_PUBLIC_API_URL||'http://localhost:8000';

export default function GoogleAccountLink({linked,requiresPassword}:{linked:boolean,requiresPassword:boolean}){
 const providers=useRemoteData<{google:boolean;google_mode?:string}>(API+'/api/auth/providers');
 const [password,setPassword]=useState('');const [busy,setBusy]=useState(false);const [error,setError]=useState('');
 if(!providers.data?.google) return null;
 async function link(e:React.FormEvent){
  e.preventDefault();setBusy(true);setError('');
  try{
   const token=getToken();
   const response=await fetch(API+(providers.data?.google_mode==='neon'?'/api/auth/neon/link':'/api/auth/google/link'),{method:'POST',credentials:'include',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify({password:requiresPassword?password:undefined})});
   setPassword('');
   const data=await response.json();
   if(!response.ok) throw new Error(data.detail||'Could not link Google.');
   location.assign(data.url);
  }catch(e){setError(e instanceof Error?e.message:'Could not link Google.');setBusy(false)}
 }
 return <section className="rounded-lg border border-line bg-white p-6 dark:border-slate-700 dark:bg-transparent"><h2 className="font-semibold">Google sign-in</h2>
 {linked?<p className="text-sm text-[var(--muted)] mt-2">Google is linked to this account. Your saved items and permissions are shared across your sign-in methods.</p>:<form onSubmit={link} className="grid gap-3 mt-2"><p className="text-sm text-[var(--muted)]">Link Google to sign in to this same account and keep your saved items and preferences.</p>{requiresPassword&&<input required type="password" autoComplete="current-password" className="input" aria-label="Current password to link Google" placeholder="Confirm your current password" value={password} onChange={e=>setPassword(e.target.value)}/>}<button disabled={busy} className="btn btn-teal w-fit disabled:opacity-50">{busy?'Opening Google…':'Link Google account'}</button>{error&&<p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}</form>}
 </section>;
}
