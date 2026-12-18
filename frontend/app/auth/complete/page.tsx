'use client';
import {useEffect,useState} from 'react'; import Link from 'next/link'; import {LogoMark} from '@/components/Logo'; import {Loader2} from 'lucide-react';
// Landing after OAuth redirect flow: the backend set the HttpOnly ti_session cookie.
// Confirm the session, then continue to the requested destination.
export default function Page(){
 const [err,setErr]=useState('');
 useEffect(()=>{ (async()=>{
  try{
   const qs=new URLSearchParams(location.search); const nxt=qs.get('next'); const dest=nxt&&nxt.startsWith('/')&&!nxt.startsWith('//')?nxt:'/account';
   const r=await fetch((process.env.NEXT_PUBLIC_API_URL||'http://localhost:8000')+'/api/me',{credentials:'include'});
   if(r.ok){ location.replace(dest) } else setErr('oauth_failed');
  }catch{ setErr('oauth_failed') }
 })() },[]);
 return <div className="container-x py-24 flex flex-col items-center gap-4 text-center"><LogoMark height={64}/>
  {err?<><p className="text-red-600 font-medium">Sign-in failed. Please try again.</p><Link href="/login?error=oauth_failed" className="btn btn-teal">Back to sign in</Link></>
  :<p className="text-muted flex items-center gap-2"><Loader2 className="animate-spin" size={18}/>Completing sign-in…</p>}
 </div>
}
