'use client';
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {StatusSkeleton} from '@/components/PageSkeleton';
import {postAuth,saveToken} from '@/lib/auth';

export default function NeonCallback(){
 const pending=useRef<Promise<any>|null>(null);
 const [error,setError]=useState('');
 useEffect(()=>{
  let active=true;
  if(!pending.current){
   const query=new URLSearchParams(location.search);
   const state=query.get('state'); const verifier=query.get('neon_auth_session_verifier');
   // Remove the short-lived verifier before any subsequent navigation or reads.
   history.replaceState(null,'','/auth/neon/callback');
   pending.current=state&&verifier ? postAuth('/api/auth/neon/exchange',{state,verifier}) : Promise.reject(new Error('Sign-in session is missing or expired. Please start again.'));
  }
  pending.current.then(data=>{
   if(!active) return;
   saveToken(data.token,true);
   const next=String(data.next_path||'/account');
   location.replace(next.startsWith('/')&&!next.startsWith('//')&&!next.includes('\\')?next:'/account');
  }).catch(e=>{if(active) setError(e.message||'Google sign-in could not be completed.')});
  return()=>{active=false};
 },[]);
 if(!error) return <StatusSkeleton label="Completing Google sign-in…"/>;
 return <div className="site-page container-x py-12 max-w-xl"><h1 className="ui-title">Google sign-in</h1><p className="mt-4 text-sm" role="alert">{error}</p><div className="flex gap-3 mt-6"><Link className="btn btn-teal" href="/login">Back to sign in</Link><Link className="btn" href="/account">Open account</Link></div></div>;
}
