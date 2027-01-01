const API = (process.env.BACKEND_URL || process.env.API_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === 'development' ? 'http://localhost:8000' : '')).replace(/\/+$/, '');
export async function api(path:string,opts:any={}){
 const controller = new AbortController();
 const abort = () => controller.abort();
 const timeout = setTimeout(abort, 18000);
 if (opts.signal?.aborted) abort();
 opts.signal?.addEventListener('abort', abort, { once: true });
 try {
  const attempts = !opts.method || opts.method.toUpperCase() === 'GET' ? 2 : 1;
  for (let attempt=0; attempt<attempts; attempt++) {
   try {
    const r=await fetch(`${API}${path}`,{...opts,cache:'no-store',signal:controller.signal,headers:{'Content-Type':'application/json',...(opts.headers||{})}});
    if(r.status>=500 && attempt+1<attempts && !controller.signal.aborted) { await r.body?.cancel(); continue; }
    if(!r.ok) return null;
    return await r.json();
   } catch { if(controller.signal.aborted || attempt+1===attempts) return null; }
  }
  return null;
 } finally { clearTimeout(timeout); opts.signal?.removeEventListener('abort',abort); }
}
export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://tripuraindex.in').replace(/\/+$/, '');
export function fmtDate(d:any){ if(!d) return null; try{return new Date(d).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}catch{return String(d)} }
