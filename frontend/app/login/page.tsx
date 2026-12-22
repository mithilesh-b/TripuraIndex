'use client';
import {useEffect,useState} from 'react'; import Link from 'next/link'; import {Mail,Lock,Eye,EyeOff,Loader2,ArrowRight} from 'lucide-react';
import AuthShell from '@/components/AuthShell'; import SocialAuth from '@/components/SocialAuth'; import {AUTH_STRINGS,postAuth,saveToken,getToken,safeNext} from '@/lib/auth';
export default function Page(){
 const [bn,setBn]=useState(false); const [e,setE]=useState(''); const [p,setP]=useState(''); const [show,setShow]=useState(false); const [remember,setRemember]=useState(true); const [busy,setBusy]=useState(false); const [err,setErr]=useState('');
 const s=AUTH_STRINGS[bn?'bn':'en'];
 useEffect(()=>{ setBn(document.cookie.includes('ti_lang=bn')); if(getToken()) location.replace('/account');
  const er=new URLSearchParams(location.search).get('error');
  if(er) setErr(er==='account_link_required'?'This email already has an account. Sign in with your existing method, then link Google from Account.':er==='google_not_configured'?'Google sign-in is not configured by the site owner yet.':er==='apple_not_configured'?'Apple sign-in is not configured by the site owner yet.':er==='invalid_state'?'Sign-in session expired. Please try again.':'Social sign-in failed. Please try again.');
 },[]);
 async function go(ev:any){ ev.preventDefault(); setBusy(true); setErr(''); try{ const j=await postAuth('/api/auth/login',{email:e,password:p}); saveToken(j.token,remember); location.href=safeNext(); }catch(x:any){ setErr(x.message) } setBusy(false) }
 return <AuthShell title={s.welcomeBack} subtitle={s.welcomeSub} switchText={s.noAccount} switchHref={`/register${typeof location!=='undefined'&&location.search?location.search:''}`} switchLabel={s.register}>
  <form onSubmit={go} className="mt-7 grid gap-4" noValidate={false}>
   {err&&<div role="alert" className="text-sm bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3">{err}</div>}
   <label className="block"><span className="text-sm font-semibold">{s.email}</span>
    <span className="relative block mt-1.5"><Mail size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--muted)]"/>
    <input required type="email" autoComplete="email" value={e} onChange={x=>setE(x.target.value)} placeholder="you@example.com" className="input !rounded-full !pl-11 !py-3"/></span></label>
   <label className="block"><span className="text-sm font-semibold">{s.password}</span>
    <span className="relative block mt-1.5"><Lock size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--muted)]"/>
    <input required type={show?'text':'password'} autoComplete="current-password" value={p} onChange={x=>setP(x.target.value)} placeholder="••••••••" className="input !rounded-full !pl-11 !pr-20 !py-3"/>
    <button type="button" onClick={()=>setShow(!show)} aria-label={show?s.hide:s.show} className="absolute right-4 top-1/2 -translate-y-1/2 text-[var(--muted)] inline-flex items-center gap-1 text-xs font-semibold">{show?<EyeOff size={17}/>:<Eye size={17}/>}{show?s.hide:s.show}</button></span></label>
   <div className="flex items-center justify-between text-sm">
    <label className="inline-flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={remember} onChange={x=>setRemember(x.target.checked)} className="accent-[var(--accent)] w-4 h-4"/>{s.remember}</label>
    <Link href="/forgot-password" className="text-[var(--accent)] font-semibold hover:underline">{s.forgot}</Link>
   </div>
   <button disabled={busy} className="btn btn-teal w-full justify-center !py-3.5 text-base disabled:opacity-60">{busy?<Loader2 className="animate-spin" size={19}/>:<>{s.login}<ArrowRight size={18}/></>}</button>
  </form>
  <SocialAuth lang={bn?'bn':'en'} onError={setErr}/>
 </AuthShell>
}
