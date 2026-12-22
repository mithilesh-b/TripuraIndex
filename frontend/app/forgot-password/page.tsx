'use client';
import {useEffect,useState} from 'react'; import Link from 'next/link'; import {Mail,Loader2,KeyRound} from 'lucide-react';
import AuthShell from '@/components/AuthShell'; import {AUTH_STRINGS,postAuth} from '@/lib/auth';
export default function Page(){ const [bn,setBn]=useState(false); const [e,setE]=useState(''); const [busy,setBusy]=useState(false); const [done,setDone]=useState(''); const [err,setErr]=useState(''); const s=AUTH_STRINGS[bn?'bn':'en'];
 useEffect(()=>{ setBn(document.cookie.includes('ti_lang=bn')) },[]);
 async function go(ev:any){ ev.preventDefault(); setBusy(true); setErr(''); try{ const j=await postAuth('/api/auth/forgot',{email:e}); setDone(j.message) }catch(x:any){ setErr(x.message) } setBusy(false) }
 return <AuthShell title={s.resetTitle} subtitle={s.resetSub} switchText={s.haveAccount} switchHref="/login" switchLabel={s.login}>
  <form onSubmit={go} className="mt-7 grid gap-4">{err&&<div role="alert" className="text-sm bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3">{err}</div>}{done&&<div className="text-sm bg-[var(--accent-soft)] border border-[var(--glass-border)] text-[var(--accent)] rounded-xl px-4 py-3">{done}</div>}
  <label className="block"><span className="text-sm font-semibold">{s.email}</span><span className="relative block mt-1.5"><Mail size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--muted)]"/><input required type="email" autoComplete="email" value={e} onChange={x=>setE(x.target.value)} className="input !rounded-full !pl-11 !py-3" placeholder="you@example.com"/></span></label>
  <button disabled={busy} className="btn btn-teal w-full justify-center !py-3.5 disabled:opacity-60">{busy?<Loader2 className="animate-spin" size={19}/>:<><KeyRound size={17}/>{s.sendReset}</>}</button>
  <Link href="/login" className="text-sm text-[var(--accent)] font-semibold text-center">← {s.backLogin}</Link></form>
 </AuthShell> }
