'use client';
import {Suspense,useEffect,useState} from 'react'; import {useSearchParams} from 'next/navigation'; import Link from 'next/link'; import {CheckCircle2,Loader2,XCircle} from 'lucide-react';
import {LogoMark} from '@/components/Logo'; import {postAuth} from '@/lib/auth';
function Inner(){ const [state,setState]=useState<'busy'|'ok'|'err'>('busy'); const token=useSearchParams().get('token')||'';
 useEffect(()=>{ postAuth('/api/auth/verify-email',{token}).then(()=>setState('ok')).catch(()=>setState('err')) },[token]);
 return <div className="container-x py-24 flex flex-col items-center gap-4 text-center max-w-md mx-auto"><LogoMark height={64}/>
  {state==='busy'&&<p className="text-muted flex items-center gap-2"><Loader2 className="animate-spin" size={18}/>Verifying your email…</p>}
  {state==='ok'&&<><CheckCircle2 className="text-secondary" size={40}/><h1 className="text-2xl font-extrabold">Email verified</h1><p className="text-muted">Your Tripura Index account email is verified.</p><Link href="/account" className="btn btn-teal">Go to my account</Link></>}
  {state==='err'&&<><XCircle className="text-red-600" size={40}/><h1 className="text-2xl font-extrabold">Link invalid or expired</h1><p className="text-muted">This verification link has expired. Sign in and resend a new one from your account.</p><Link href="/login" className="btn btn-teal">Sign in</Link></>}
 </div> }
export default function Page(){ return <Suspense fallback={null}><Inner/></Suspense> }
