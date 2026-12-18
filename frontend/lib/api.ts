const API = process.env.API_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
export async function api(path:string,opts:any={}){
 try{ const r=await fetch(`${API}${path}`,{cache:'no-store',headers:{'Content-Type':'application/json',...(opts.headers||{})},...opts}); if(!r.ok) return null; return await r.json(); }catch{ return null; }
}
export const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://tripuraindex.in';
export function fmtDate(d:any){ if(!d) return null; try{return new Date(d).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}catch{return String(d)} }
