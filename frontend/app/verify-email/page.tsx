'use client';
import {Suspense,useEffect,useState} from 'react'; import {useSearchParams} from 'next/navigation'; import Link from 'next/link'; import {CheckCircle2,XCircle} from 'lucide-react';
import {LogoMark} from '@/components/Logo'; import {postAuth} from '@/lib/auth';
import { StatusSkeleton } from '@/components/PageSkeleton';
function Inner(){ const [state,setState]=useState<'busy'|'ok'|'err'>('busy'); const token=useSearchParams().get('token')||'';
 useEffect(()=>{ postAuth('/api/auth/verify-email',{token}).then(()=>setState('ok')).catch(()=>setState('err')) },[token]);
 if(state==='busy') return <StatusSkeleton label="Verifying your email…" />;
 return <div className="site-page container-x py-8"><div className="ui-status-panel flex flex-col items-center gap-4"><LogoMark height={64}/>
  {state==='ok'&&<><CheckCircle2 className="text-[var(--accent)]" size={40}/><h1 className="text-2xl font-bold">Email verified</h1><p className="text-[var(--muted)]">Your Tripura Index account email is verified.</p><Link href="/account" className="btn btn-teal">Go to my account</Link></>}
  {state==='err'&&<><XCircle className="text-red-600" size={40}/><h1 className="text-2xl font-bold">Link invalid or expired</h1><p className="text-[var(--muted)]">This verification link has expired. Sign in and resend a new one from your account.</p><Link href="/login" className="btn btn-teal">Sign in</Link></>}
 </div></div> }
export default function Page(){ return <Suspense fallback={<StatusSkeleton label="Verifying your email…" />}><Inner/></Suspense> }
