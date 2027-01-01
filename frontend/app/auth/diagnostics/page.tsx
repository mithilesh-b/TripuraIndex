'use client';
import {CheckCircle2,XCircle} from 'lucide-react';
import {Crumb} from '@/components/Cards';
import { LoadingRegion, SkeletonRows } from '@/components/Skeleton';
import { useRemoteData } from '@/lib/useRemoteData';
// Development-only diagnostics (backend returns 404 in production). Never shows secret values.
export default function Page(){
 const resource=useRemoteData<any>((((process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === 'development' ? 'http://localhost:8000' : '')).replace(/\/+$/, '')))+'/api/auth/diagnostics');
 const rep=resource.data; const err=resource.status===404?'Diagnostics are disabled in production.':resource.error;
 return <div className="site-page container-x py-8 md:py-10 max-w-3xl"><Crumb items={[{label:'Home',href:'/'},{label:'Auth diagnostics'}]}/>
 <p className="ui-eyebrow">Development</p>
 <h1 className="ui-title mt-2">Authentication diagnostics</h1><p className="text-[var(--muted)] text-sm mt-2">Development only. Shows configuration status — never secret values.</p>
 {resource.loading&&<LoadingRegion className="mt-6" label="Loading authentication diagnostics…"><SkeletonRows count={9} /></LoadingRegion>}
 {err&&<div className="mt-8 rounded-xl border border-[var(--rule)] px-4 py-3 text-sm" role="alert"><p>{err}</p>{resource.status!==404&&<button onClick={resource.reload} className="mt-3 text-[var(--accent)] underline">Retry</button>}</div>}
 {rep&&<div className="overflow-hidden rounded-lg border border-line bg-white dark:border-slate-700 dark:bg-transparent mt-6"><table className="w-full text-sm"><thead><tr className="bg-[var(--surface-soft)] text-left"><th className="px-4 py-3">Check</th><th className="px-4 py-3 w-36">Result</th><th className="px-4 py-3">Detail</th></tr></thead>
 <tbody>{rep.checks.map((c:any)=><tr key={c.check} className="border-t border-line align-top"><td className="px-4 py-3 font-medium">{c.check}</td>
 <td className="px-4 py-3">{['PASS','Configured','Installed'].includes(c.result)?<span className="inline-flex items-center gap-1 text-[var(--accent)] font-bold"><CheckCircle2 size={16}/>{c.result}</span>:<span className="inline-flex items-center gap-1 text-red-600 font-bold"><XCircle size={16}/>{c.result}</span>}</td>
 <td className="px-4 py-3 text-[var(--muted)]">{c.detail}</td></tr>)}</tbody></table></div>}
 </div>
}
