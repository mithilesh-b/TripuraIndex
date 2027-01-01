'use client';
import {useEffect,useRef,useState} from 'react'; import Link from 'next/link'; import {LogoMark} from '@/components/Logo';
import { StatusSkeleton } from '@/components/PageSkeleton';
import { postAuth,saveToken,clearToken } from '@/lib/auth';
// Landing after OAuth redirect flow: the backend set the HttpOnly ti_session cookie.
// Confirm the session, then continue to the requested destination.
export default function Page(){
 const pending=useRef<Promise<any>|null>(null);
 const [error,setError]=useState('');
 useEffect(()=>{
   let active=true;
   if(!pending.current){clearToken();pending.current=postAuth('/api/auth/session',{});}
   pending.current.then(data=>{
    if(!active) return;
    saveToken(data.token,true);
    const qs=new URLSearchParams(location.search); const nxt=qs.get('next'); const dest=nxt&&nxt.startsWith('/')&&!nxt.startsWith('//')&&!nxt.includes('\\')?nxt:'/account';
    location.replace(dest);
   }).catch(e=>{if(active)setError(e.message||'Sign-in failed')});
   return()=>{active=false};
 },[]);
 if(!error) return <StatusSkeleton label="Completing sign-in…" />;
 return <div className="site-page container-x py-8"><div className="ui-status-panel flex flex-col items-center gap-4"><LogoMark height={64}/>
  <p className="text-red-600 font-medium" role="alert">Sign-in failed. Please try again.</p><Link href="/login?error=oauth_failed" className="btn btn-teal">Back to sign in</Link>
 </div></div>
}
