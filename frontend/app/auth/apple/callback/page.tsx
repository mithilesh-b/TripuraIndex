'use client';
import {useEffect,useState} from 'react'; import Link from 'next/link'; import {LogoMark} from '@/components/Logo';
// Fallback landing for the Apple popup flow (and form_post redirects if mode is ever switched).
// With usePopup:true the main window receives the ID token directly and this page is not normally visited.
export default function Page(){ const [msg,setMsg]=useState('Completing Apple sign-in…');
 useEffect(()=>{ const h=new URLSearchParams(location.hash.replace('#','')); const q=new URLSearchParams(location.search); const tok=q.get('id_token')||h.get('id_token');
  if(!tok){ setMsg('You can close this window and continue sign-in on the previous tab.'); return }
  (async()=>{ try{ const r=await fetch((process.env.NEXT_PUBLIC_API_URL||'http://localhost:8000')+'/api/auth/apple',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id_token:tok})}); const j=await r.json(); if(j.token){ localStorage.setItem('ti_token',j.token); location.href='/account' } else setMsg('Apple sign-in failed. Please try again from the login page.') }catch{ setMsg('Apple sign-in failed. Please try again.') } })();
 },[]);
 return <div className="container-x py-20 flex flex-col items-center gap-4 text-center"><LogoMark height={64}/><p className="text-muted">{msg}</p><Link href="/login" className="btn btn-teal">Go to sign in</Link></div> }
