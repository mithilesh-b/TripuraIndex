'use client';
import {useEffect,useState} from 'react'; import Link from 'next/link'; import {User,Mail,Lock,Eye,EyeOff,Loader2,ArrowRight,Check} from 'lucide-react';
import AuthShell from '@/components/AuthShell'; import SocialAuth from '@/components/SocialAuth'; import {AUTH_STRINGS,postAuth,saveToken,getToken,safeNext} from '@/lib/auth';
function strength(pw:string){ let n=0; if(pw.length>=8)n++; if(/[A-Z]/.test(pw))n++; if(/[0-9]/.test(pw))n++; if(/[^A-Za-z0-9]/.test(pw))n++; return n }
export default function Page(){
 const [bn,setBn]=useState(false); const [f,setF]=useState<any>({}); const [confirm,setConfirm]=useState(''); const [show,setShow]=useState(false); const [agree,setAgree]=useState(false); const [busy,setBusy]=useState(false); const [err,setErr]=useState('');
 const s=AUTH_STRINGS[bn?'bn':'en']; const sc=strength(f.password||'');
 useEffect(()=>{ setBn(document.cookie.includes('ti_lang=bn')); if(getToken()) location.replace('/account') },[]);
 const set=(k:string)=>(e:any)=>setF({...f,[k]:e.target.value});
 async function go(ev:any){ ev.preventDefault(); setErr(''); if(f.password!==confirm){setErr(bn?'পাসওয়ার্ড দুটি মিলছে না।':'Passwords do not match.');return} if(!agree){setErr(bn?'অনুগ্রহ করে শর্তাবলীতে সম্মত হোন।':'Please agree to continue.');return}
  setBusy(true); try{ const j=await postAuth('/api/auth/register',f); saveToken(j.token,true); location.href=safeNext(); }catch(x:any){ setErr(x.message) } setBusy(false) }
 const field=(label:string,icon:any,input:any)=><label className="block"><span className="text-sm font-semibold">{label}</span><span className="relative block mt-1.5">{icon}{input}</span></label>;
 return <AuthShell title={s.createTitle} subtitle={s.createSub} switchText={s.haveAccount} switchHref="/login" switchLabel={s.login}>
  <form onSubmit={go} className="mt-7 grid gap-4">
   {err&&<div role="alert" className="text-sm bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3">{err}</div>}
   {field(s.name,<User size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--muted)]"/>,<input required autoComplete="name" onChange={set('name')} placeholder={bn?'আপনার নাম':'Your name'} className="input !rounded-full !pl-11 !py-3"/>)}
   {field(s.email,<Mail size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--muted)]"/>,<input required type="email" autoComplete="email" onChange={set('email')} placeholder="you@example.com" className="input !rounded-full !pl-11 !py-3"/>)}
   <label className="block"><span className="text-sm font-semibold">{s.password}</span>
    <span className="relative block mt-1.5"><Lock size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--muted)]"/>
    <input required minLength={8} type={show?'text':'password'} autoComplete="new-password" value={f.password||''} onChange={set('password')} placeholder={bn?'কমপক্ষে ৮ অক্ষর':'At least 8 characters'} className="input !rounded-full !pl-11 !pr-20 !py-3"/>
    <button type="button" onClick={()=>setShow(!show)} aria-label={show?s.hide:s.show} className="absolute right-4 top-1/2 -translate-y-1/2 text-[var(--muted)] inline-flex items-center gap-1 text-xs font-semibold">{show?<EyeOff size={17}/>:<Eye size={17}/>}{show?s.hide:s.show}</button></span>
    {f.password&&<span className="flex items-center gap-2 mt-2"><span className="flex gap-1 flex-1">{[1,2,3,4].map(i=><span key={i} className="h-1.5 flex-1 rounded-full" style={{background:i<=sc?(sc<=2?'#DC2626':sc===3?'#D97706':'var(--accent)'):'var(--rule)'}}/>)}</span><small className="text-[var(--muted)]">{[s.weak,s.fair,s.good,s.strong][Math.max(0,sc-1)]||s.weak}</small></span>}
   </label>
   {field(s.confirm,<Check size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--muted)]"/>,<input required minLength={8} type={show?'text':'password'} autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} placeholder="••••••••" className="input !rounded-full !pl-11 !py-3"/>)}
   <label className="flex gap-2.5 text-sm text-[var(--muted)] cursor-pointer leading-relaxed"><input required type="checkbox" checked={agree} onChange={e=>setAgree(e.target.checked)} className="accent-[var(--accent)] w-4 h-4 mt-0.5 shrink-0"/>{s.terms}</label>
   <button disabled={busy} className="btn btn-teal w-full justify-center !py-3.5 text-base disabled:opacity-60">{busy?<Loader2 className="animate-spin" size={19}/>:<>{s.register}<ArrowRight size={18}/></>}</button>
  </form>
  <SocialAuth lang={bn?'bn':'en'} onError={setErr}/>
 </AuthShell>
}
