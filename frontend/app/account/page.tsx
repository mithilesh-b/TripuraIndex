'use client';
import {useEffect,useState} from 'react'; import Link from 'next/link'; import {BadgeCheck,Shield,Trash2,LogOut,Bookmark,Bell} from 'lucide-react';
import {getToken,clearToken} from '@/lib/auth';
import PageSkeleton from '@/components/PageSkeleton';
import { useRemoteData } from '@/lib/useRemoteData';
import GoogleAccountLink from '@/components/GoogleAccountLink';
const API=process.env.NEXT_PUBLIC_API_URL||'http://localhost:8000';
async function authed(path:string,opts:any={}){ const t=getToken(); const r=await fetch(API+path,{credentials:'include',headers:{'Content-Type':'application/json',...(t?{Authorization:'Bearer '+t}:{})},...opts}); return r }
export default function Page(){
 const [me,setMe]=useState<any>(null); const [topics,setTopics]=useState<string[]>([]); const [districts,setDistricts]=useState<any[]>([]);
 const [name,setName]=useState(''); const [lang,setLang]=useState('en'); const [district,setDistrict]=useState(''); const [msg,setMsg]=useState('');
 const [curPw,setCurPw]=useState(''); const [newPw,setNewPw]=useState(''); const [delPw,setDelPw]=useState(''); const [confirmDel,setConfirmDel]=useState(false);
 const account=useRemoteData<any>(API+'/api/me',true);
 useEffect(()=>{ if(account.status===401||account.status===403){location.replace('/login');return} const j=account.data; if(j?.user){setMe(j);setName(j.user.name||'');setLang(j.user.lang||'en');setDistrict(j.user.district_slug||'')} },[account.data,account.status]);
 useEffect(()=>{ const controller=new AbortController(); fetch(API+'/api/districts',{signal:controller.signal}).then(r=>r.json()).then(setDistricts).catch(()=>{}); return ()=>controller.abort() },[]);
 if(account.error&&account.status!==401&&account.status!==403&&!me) return <div className="site-page container-x max-w-5xl py-8 md:py-10"><h1 className="ui-title">Could not load your account</h1><p className="mt-4 text-[var(--muted)]" role="alert">Please check your connection and try again.</p><button onClick={account.reload} className="btn btn-teal mt-5">Retry</button></div>;
 if(!me) return <PageSkeleton shape="account" />;
 const u=me.user; const isSocial=u.auth_provider&&u.auth_provider!=='local';
 async function saveProfile(e:any){ e.preventDefault(); const r=await authed('/api/me',{method:'PATCH',body:JSON.stringify({name,lang,district_slug:district||null})}); const j=await r.json(); if(r.ok){ setMe({...me,user:j.user}); if(lang) document.cookie=`ti_lang=${lang};path=/;max-age=31536000`; setMsg('Profile saved ✓') } else setMsg(j.detail||'Could not save') }
 async function sub(e:any){ e.preventDefault(); await authed('/api/notifications/subscribe',{method:'POST',body:JSON.stringify({topics})}); setMsg('Notification preferences saved ✓') }
 async function changePw(e:any){ e.preventDefault(); const r=await authed('/api/auth/change-password',{method:'POST',body:JSON.stringify({current_password:curPw,new_password:newPw})}); const j=await r.json().catch(()=>({})); setMsg(r.ok?'Password changed ✓':(j.detail||'Could not change password')); if(r.ok){setCurPw('');setNewPw('')} }
 async function resend(){ const r=await authed('/api/auth/resend-verification',{method:'POST',body:'{}'}); setMsg(r.ok?'Verification email sent (if SMTP is configured) ✓':'Could not resend — email delivery may not be configured.') }
 async function logout(){ await fetch(API+'/api/auth/logout',{method:'POST',credentials:'include'}).catch(()=>{}); clearToken(); location.href='/login' }
 async function del(){ if(!confirmDel) return; const r=await authed('/api/auth/account',{method:'DELETE',body:JSON.stringify({password:delPw})}); if(r.ok){ clearToken(); location.href='/register' } else { const j=await r.json().catch(()=>({})); setMsg(j.detail||'Could not delete account') } }
 function toggle(x:string){ setTopics(topics.includes(x)?topics.filter(y=>y!==x):[...topics,x]) }
 return <div className="site-page container-x py-8 md:py-10 max-w-5xl">
  <p className="ui-eyebrow">Account</p>
  <div className="mt-2 flex justify-between flex-wrap gap-3"><div>
   <h1 className="ui-title">Hello, {u.name||u.email}</h1>
   <p className="text-[var(--muted)] flex flex-wrap items-center gap-2 mt-1">{u.email}
   {u.email_verified?<span className="inline-flex items-center gap-1 text-[var(--accent)] font-semibold text-sm"><BadgeCheck size={16}/>Verified</span>:<button onClick={resend} className="text-[var(--accent)] font-semibold text-sm hover:underline">Verify email</button>}
   <span>· {isSocial?`Signed in with ${u.auth_provider}`:'Email sign-in'} · Free account</span></p></div>
   <button className="btn text-sm" onClick={logout}><LogOut size={16}/>Logout</button></div>
  {msg&&<p className="text-sm bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--glass-border)] rounded-xl px-4 py-3 mt-5" role="status">{msg}</p>}
  <div className="grid md:grid-cols-2 gap-5 mt-8">
   <form onSubmit={saveProfile} className="rounded-lg border border-line bg-white p-6 dark:border-slate-700 dark:bg-transparent grid gap-3 content-start"><h2 className="font-semibold">Profile</h2>
    <label className="text-sm font-semibold">Name<input value={name} onChange={e=>setName(e.target.value)} className="input mt-1"/></label>
    <label className="text-sm font-semibold">Preferred language<select value={lang} onChange={e=>setLang(e.target.value)} className="input mt-1"><option value="en">English</option><option value="bn">বাংলা</option></select></label>
    <label className="text-sm font-semibold">Preferred district<select value={district} onChange={e=>setDistrict(e.target.value)} className="input mt-1"><option value="">No preference</option>{districts.map((d:any)=><option key={d.id} value={d.slug}>{d.name}</option>)}</select></label>
    <button className="btn !bg-teal-700 hover:!bg-teal-800 text-sm w-fit">Save profile</button>
    <h3 className="font-bold mt-4 flex items-center gap-2"><Bookmark size={16} className="text-[var(--accent)]"/>Saved items</h3>
    {me.bookmarks?.length?me.bookmarks.map((b:any)=><p key={b.id} className="text-sm">{b.item_type}: {b.item_id}</p>):<p className="text-[var(--muted)] text-sm">No saved items yet. Use Save on news and job pages.</p>}
    <div className="flex flex-wrap gap-2 mt-3"><Link href="/recruitment-calendar" className="btn !bg-teal-700 hover:!bg-teal-800 text-sm">Recruitment calendar</Link><Link href="/advertise" className="btn text-sm">Place advertisement</Link></div>
   </form>
   <div className="grid gap-5 content-start">
    <form onSubmit={sub} className="rounded-lg border border-line bg-white p-6 dark:border-slate-700 dark:bg-transparent"><h2 className="font-semibold flex items-center gap-2"><Bell size={17} className="text-[var(--accent)]"/>Notification preferences</h2><p className="text-sm text-[var(--muted)] mt-1">In-app notifications; push delivery activates when a push service is configured. Never sent without consent — unsubscribe anytime here.</p>{['Breaking news','District news','Government jobs','Private jobs','Apprenticeships','Recruitment deadlines','Advertisement offers','Education updates'].map(x=><label key={x} className="flex gap-2 mt-3 text-sm"><input type="checkbox" checked={topics.includes(x)} onChange={()=>toggle(x)} className="accent-[var(--accent)]"/>{x}</label>)}<button className="btn !bg-teal-700 hover:!bg-teal-800 mt-5 text-sm">Save preferences</button></form>
    <GoogleAccountLink linked={!!u.google_linked} requiresPassword={!isSocial}/>
    {!isSocial&&<form onSubmit={changePw} className="rounded-lg border border-line bg-white p-6 dark:border-slate-700 dark:bg-transparent grid gap-3"><h2 className="font-semibold flex items-center gap-2"><Shield size={17} className="text-[var(--accent)]"/>Security — change password</h2>
     <input required type="password" autoComplete="current-password" value={curPw} onChange={e=>setCurPw(e.target.value)} placeholder="Current password" className="input"/>
     <input required minLength={8} type="password" autoComplete="new-password" value={newPw} onChange={e=>setNewPw(e.target.value)} placeholder="New password (8+ chars)" className="input"/>
     <button className="btn text-sm w-fit">Change password</button></form>}
    {isSocial&&<div className="rounded-lg border border-line bg-white p-6 dark:border-slate-700 dark:bg-transparent"><h2 className="font-semibold flex items-center gap-2"><Shield size={17} className="text-[var(--accent)]"/>Security</h2><p className="text-sm text-[var(--muted)] mt-1">You signed in with {u.auth_provider}. Password management is handled by that provider.</p></div>}
    <div className="rounded-lg border border-line bg-white p-6 dark:border-slate-700 dark:bg-transparent border-red-200"><h2 className="font-semibold text-red-700 flex items-center gap-2"><Trash2 size={17}/>Delete account</h2><p className="text-sm text-[var(--muted)] mt-1">Permanently deletes your account, saved items and conversations. This cannot be undone.</p>
     {u.auth_provider==='local'&&<input type="password" value={delPw} onChange={e=>setDelPw(e.target.value)} placeholder="Current password" className="input mt-3"/>}
     <label className="flex gap-2 mt-3 text-sm"><input type="checkbox" checked={confirmDel} onChange={e=>setConfirmDel(e.target.checked)} className="accent-red-600"/>I understand this is permanent</label>
     <button disabled={!confirmDel} onClick={del} className="btn mt-3 text-sm !bg-red-600 disabled:opacity-50">Delete my account</button></div>
   </div>
  </div>
  {u.role==='admin'&&<Link href="/admin" className="btn mt-8">Open Admin Dashboard →</Link>}
 </div>
}
