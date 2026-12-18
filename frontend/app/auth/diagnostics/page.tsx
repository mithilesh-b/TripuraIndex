'use client';
import {useEffect,useState} from 'react'; import {CheckCircle2,XCircle,Loader2} from 'lucide-react';
import {Crumb} from '@/components/Cards';
// Development-only diagnostics (backend returns 404 in production). Never shows secret values.
export default function Page(){
 const [rep,setRep]=useState<any>(null); const [err,setErr]=useState('');
 useEffect(()=>{ fetch((process.env.NEXT_PUBLIC_API_URL||'http://localhost:8000')+'/api/auth/diagnostics').then(async r=>{ if(!r.ok) throw new Error(r.status===404?'Diagnostics are disabled in production.':'Backend unreachable'); setRep(await r.json()) }).catch(e=>setErr(e.message)) },[]);
 return <div className="container-x py-10 max-w-3xl"><Crumb items={[{label:'Home',href:'/'},{label:'Auth diagnostics'}]}/>
 <h1 className="text-3xl font-extrabold">Authentication diagnostics</h1><p className="text-muted text-sm mt-2">Development only. Shows configuration status — never secret values.</p>
 {!rep&&!err&&<p className="mt-8 flex items-center gap-2 text-muted"><Loader2 className="animate-spin" size={18}/>Loading…</p>}
 {err&&<p className="mt-8 bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm" role="alert">{err}</p>}
 {rep&&<div className="card overflow-hidden mt-6"><table className="w-full text-sm"><thead><tr className="bg-[#F4F8F7] dark:bg-white/5 text-left"><th className="px-4 py-3">Check</th><th className="px-4 py-3 w-36">Result</th><th className="px-4 py-3">Detail</th></tr></thead>
 <tbody>{rep.checks.map((c:any)=><tr key={c.check} className="border-t border-line align-top"><td className="px-4 py-3 font-medium">{c.check}</td>
 <td className="px-4 py-3">{['PASS','Configured','Installed'].includes(c.result)?<span className="inline-flex items-center gap-1 text-secondary font-bold"><CheckCircle2 size={16}/>{c.result}</span>:<span className="inline-flex items-center gap-1 text-red-600 font-bold"><XCircle size={16}/>{c.result}</span>}</td>
 <td className="px-4 py-3 text-muted">{c.detail}</td></tr>)}</tbody></table></div>}
 </div>
}
