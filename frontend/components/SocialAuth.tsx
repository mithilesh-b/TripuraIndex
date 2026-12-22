'use client';
import {AlertTriangle} from 'lucide-react'; import {AUTH_STRINGS} from '@/lib/auth';
import { LoadingRegion, Skeleton } from './Skeleton';
import { useRemoteData } from '@/lib/useRemoteData';
const API=process.env.NEXT_PUBLIC_API_URL||'http://localhost:8000';
function GoogleG(){return <svg width="19" height="19" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/></svg>}
function AppleLogo(){return <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.526-.065 2.105-.98 3.958-.98 1.85 0 2.43.98 4.079.955 1.688-.026 2.76-1.485 3.784-2.949 1.196-1.729 1.688-3.4 1.716-3.487-.039-.018-3.291-1.24-3.33-4.923-.038-3.09 2.478-4.548 2.604-4.65-1.427-2.049-3.64-2.333-4.42-2.365-1.891-.189-3.46 1.145-4.385 1.145zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.27 3.728 1.34.104 2.715-.67 3.557-1.716z"/></svg>}
type Prov={google:boolean,apple:boolean};
// Buttons reflect REAL backend configuration (/api/auth/providers):
//  - unreachable backend  -> distinct error state (not "unconfigured")
//  - provider configured  -> active link into the backend OAuth flow
//  - provider not configured -> disabled button + per-provider setup-required note
export default function SocialAuth({lang,onError}:{lang:'en'|'bn',onError:(m:string)=>void}){
 const resource=useRemoteData<Prov>(API+'/api/auth/providers'); const prov=resource.data; const unreachable=!!resource.error;
 const s=AUTH_STRINGS[lang]; const bn=lang==='bn';
 const next=(()=>{ try{ const n=new URLSearchParams(location.search).get('next'); return n&&n.startsWith('/')&&!n.startsWith('//')?`?next=${encodeURIComponent(n)}`:'' }catch{ return '' } })();
 const cls="w-full inline-flex items-center justify-center gap-2.5 rounded-full py-2.5 font-semibold transition";
 const dis=" opacity-60 cursor-not-allowed";
 return <div>
  <div className="flex items-center gap-3 my-5" role="separator"><span className="h-px flex-1 bg-line"/><span className="text-xs text-[var(--muted)] font-medium">{s.orContinue}</span><span className="h-px flex-1 bg-line"/></div>
  {resource.loading?<LoadingRegion label={bn?'সাইন-ইন অপশন লোড হচ্ছে…':'Loading sign-in options…'}><div className="grid gap-2.5"><Skeleton className="h-11 w-full !rounded-full" /><Skeleton className="h-11 w-full !rounded-full" /></div></LoadingRegion>:<div className="grid gap-2.5">
   {prov?.google?<a href={`${API}/api/auth/google/login${next}`} className={`${cls} border border-line bg-white dark:bg-transparent hover:border-secondary`}><GoogleG/>{s.google}</a>
   :<button type="button" disabled className={`${cls} border border-line bg-white dark:bg-transparent${dis}`}><GoogleG/>{s.google}</button>}
   {prov?.apple?<a href={`${API}/api/auth/apple/login${next}`} className={`${cls} bg-black text-white hover:bg-neutral-800`}><AppleLogo/>{s.apple}</a>
   :<button type="button" disabled className={`${cls} bg-black text-white${dis}`}><AppleLogo/>{s.apple}</button>}
  </div>}
  {unreachable&&<p className="text-[11px] text-red-600 text-center mt-2.5 flex items-start justify-center gap-1.5" role="alert"><AlertTriangle size={13} className="shrink-0 mt-px"/>{bn?'সাইন-ইন সার্ভারে পৌঁছানো যাচ্ছে না। ব্যাকএন্ড চলছে কিনা (পোর্ট 8000) দেখে রিফ্রেশ করুন।':'Can\'t reach the sign-in server. Make sure the backend is running (port 8000), then refresh.'}</p>}
  {unreachable&&<button type="button" onClick={resource.reload} className="mx-auto mt-2 block text-xs font-medium text-[var(--accent)] underline">{bn?'আবার চেষ্টা করুন':'Retry'}</button>}
  {prov&&(!prov.google||!prov.apple)&&<div className="text-[11px] text-[var(--muted)] text-center mt-2.5 leading-relaxed space-y-0.5">
   {!prov.google&&<p>{bn?'Google: সেটআপ প্রয়োজন — সাইট মালিককে GOOGLE_CLIENT_ID/SECRET যোগ করতে হবে।':'Google: setup required — site owner must add GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET.'}</p>}
   {!prov.apple&&<p>{bn?'Apple: সেটআপ অপেক্ষমাণ — Apple Developer কনফিগারেশন প্রয়োজন।':'Apple: awaiting owner configuration — Apple Developer setup required.'}</p>}
  </div>}
 </div>
}
