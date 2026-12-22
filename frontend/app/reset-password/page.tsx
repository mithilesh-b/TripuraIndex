'use client';
import {Suspense,useEffect,useState} from 'react'; import {useSearchParams} from 'next/navigation'; import Link from 'next/link'; import {Lock,Loader2,Check} from 'lucide-react';
import AuthShell from '@/components/AuthShell'; import {AUTH_STRINGS,postAuth} from '@/lib/auth';
import PageSkeleton from '@/components/PageSkeleton';
function Inner(){ const [bn,setBn]=useState(false); const [pw,setPw]=useState(''); const [busy,setBusy]=useState(false); const [done,setDone]=useState(false); const [err,setErr]=useState(''); const s=AUTH_STRINGS[bn?'bn':'en']; const token=useSearchParams().get('token')||'';
 useEffect(()=>{ setBn(document.cookie.includes('ti_lang=bn')) },[]);
 async function go(ev:any){ ev.preventDefault(); setBusy(true); setErr(''); try{ await postAuth('/api/auth/reset',{token,password:pw}); setDone(true) }catch(x:any){ setErr(x.message) } setBusy(false) }
 return <AuthShell title={s.resetTitle} subtitle={s.newPw} switchText={s.haveAccount} switchHref="/login" switchLabel={s.login}>
  <form onSubmit={go} className="mt-7 grid gap-4">{err&&<div role="alert" className="text-sm bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3">{err}</div>}{done&&<div className="text-sm bg-[var(--accent-soft)] border border-[var(--glass-border)] text-[var(--accent)] rounded-xl px-4 py-3 flex gap-2"><Check size={17}/>{s.resetDone}</div>}
  <label className="block"><span className="text-sm font-semibold">{s.newPw}</span><span className="relative block mt-1.5"><Lock size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--muted)]"/><input required minLength={8} type="password" autoComplete="new-password" value={pw} onChange={x=>setPw(x.target.value)} className="input !rounded-full !pl-11 !py-3" placeholder="••••••••"/></span></label>
  <button disabled={busy||done} className="btn btn-teal w-full justify-center !py-3.5 disabled:opacity-60">{busy?<Loader2 className="animate-spin" size={19}/>:s.sendReset.replace('link','password')}</button>
  {done&&<Link href="/login" className="btn w-full justify-center">{s.login}</Link>}</form>
 </AuthShell> }
export default function Page(){ return <Suspense fallback={<PageSkeleton shape="password" />}><Inner/></Suspense> }
