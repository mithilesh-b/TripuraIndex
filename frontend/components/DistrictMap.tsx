'use client';
import {useEffect,useMemo,useState} from 'react'; import type {ReactNode} from 'react'; import {useRouter} from 'next/navigation'; import {Search,RotateCcw} from 'lucide-react';
import { DistrictMapPlaceholder, LoadingRegion } from './Skeleton';
type Props={selected?:string;lang?:string;compact?:boolean;searchIcon?:ReactNode;resetIcon?:ReactNode};
export default function DistrictMap({selected,lang='en',compact=false,searchIcon,resetIcon}:Props){
 const router=useRouter(); const [fc,setFc]=useState<any>(null); const [hover,setHover]=useState<any>(null); const [q,setQ]=useState(''); const [zoom,setZoom]=useState(1);
 const [failed,setFailed]=useState(false);
 useEffect(()=>{
  if (failed) return;
  const controller = new AbortController();
  const timeout = setTimeout(() => { setFailed(true); controller.abort(); }, 20000);
  async function loadMap() {
   try {
    const response = await fetch('/tripura-districts.geojson', { signal: controller.signal });
    if (!response.ok) throw new Error('Map unavailable');
    const data = await response.json();
    if (!Array.isArray(data.features)) throw new Error('Invalid map');
    if (!controller.signal.aborted) setFc(data);
   } catch {
    if (!controller.signal.aborted) setFailed(true);
   } finally {
    clearTimeout(timeout);
   }
  }
  loadMap();
  return () => { clearTimeout(timeout); controller.abort(); };
 },[failed]);
 const model=useMemo(()=>{ if(!fc) return null;
  let minx=1e9,miny=1e9,maxx=-1e9,maxy=-1e9;
  const feats=fc.features.map((f:any)=>{ const rings=f.geometry.type==='Polygon'?f.geometry.coordinates:[];
   let cx=0,cy=0,n=0; const paths:string[]=[];
   rings.forEach((ring:any)=>{ const pts=ring.map(([lon,lat]:any)=>{ n++; cx+=lon; cy+=lat; minx=Math.min(minx,lon); maxx=Math.max(maxx,lon); miny=Math.min(miny,lat); maxy=Math.max(maxy,lat); return [lon,lat]; });
    paths.push(pts); });
   return {...f,paths,centroid:n?[cx/n,cy/n]:[91.8,23.9]}; });
  const W=compact ? 600 : 820,H=640,pad=18;
  const scale=Math.min((W-2*pad)/(maxx-minx || 1), (H-2*pad)/(maxy-miny || 1));
  const px=(lon:number)=>W/2 + (lon-(minx+maxx)/2)*scale;
  const py=(lat:number)=>H/2 - (lat-(miny+maxy)/2)*scale;
  return {feats,W,H,px,py};
 },[fc,compact]);
 if (failed) return (
  <button onClick={()=>setFailed(false)} className="p-4 text-sm font-medium underline">
   {lang==='bn'?'মানচিত্র আবার লোড করুন':'Retry loading the district map'}
  </button>
 );
 if(!model) return <LoadingRegion label={lang==='bn'?'মানচিত্র লোড হচ্ছে…':'Loading Tripura map…'}><DistrictMapPlaceholder compact={compact} /></LoadingRegion>;
 return <div>
  <div className="flex flex-wrap gap-2 items-center mb-3">
   <label className="flex items-center gap-2 border rounded-full px-3 py-1.5 bg-white dark:bg-transparent basis-full sm:flex-1 min-w-[180px]">{searchIcon ?? <Search size={16}/>}<input value={q} onChange={e=>setQ(e.target.value)} placeholder={lang==='bn'?'জেলা খুঁজুন':'Search district'} aria-label="Search district" className="outline-none bg-transparent w-full text-sm"/></label>
   <button onClick={()=>setZoom(z=>Math.min(2,z+0.4))} className="border rounded-full px-3 py-1.5 text-sm font-semibold" aria-label="Zoom in">+</button>
   <button onClick={()=>setZoom(z=>Math.max(0.6,z-0.4))} className="border rounded-full px-3 py-1.5 text-sm font-semibold" aria-label="Zoom out">−</button>
   <button onClick={()=>setZoom(1)} className="border rounded-full px-3 py-1.5 text-sm inline-flex items-center gap-1">{resetIcon ?? <RotateCcw size={14}/>}{lang==='bn'?'রিসেট':'Reset'}</button>
  </div>
  {q&&<div className="flex flex-wrap gap-2 mb-3">{model.feats.filter((f:any)=>f.properties.name.toLowerCase().includes(q.toLowerCase())).map((f:any)=><button key={f.properties.slug} onClick={()=>router.push(`/districts/${f.properties.slug}`)} className="border rounded-full px-3 py-1 text-sm hover:border-secondary">{f.properties.name}</button>)}</div>}
  <div className={compact ? 'district-map-viewport district-map-viewport--compact' : 'district-map-viewport'}>
   <svg viewBox={`0 0 ${model.W} ${model.H}`} role="group" aria-label="Interactive map of Tripura districts" className="mx-auto block max-w-none select-none" style={{height: `${zoom*100}%`, width: 'auto'}}>
    {model.feats.map((f:any)=>{ const sel=f.properties.slug===selected; const paths=f.paths.map((ring:any[])=>`M${ring.map(([lon,lat]:any)=>`${model.px(lon).toFixed(1)},${model.py(lat).toFixed(1)}`).join(' L')} Z`).join(' ');
     return <g key={f.properties.slug}>
      <path d={paths} tabIndex={0} role="button" aria-label={`${f.properties.name} district`} fill={sel?'var(--accent)':hover===f.properties.slug?'var(--map-hover)':'var(--map-fill)'} stroke="var(--map-stroke)" strokeWidth={sel?2.2:1.2}
       className="cursor-pointer outline-none focus:stroke-[var(--accent)] focus:stroke-[2.5px] transition-colors"
       onMouseEnter={()=>setHover(f.properties.slug)} onMouseLeave={()=>setHover(null)} onFocus={()=>setHover(f.properties.slug)} onBlur={()=>setHover(null)}
       onClick={()=>router.push(`/districts/${f.properties.slug}`)} onKeyDown={(e:any)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();router.push(`/districts/${f.properties.slug}`)}}}>
       <title>{f.properties.name}</title></path>
     </g>})}
    {model.feats.map((feature:any) => (
      <text key={feature.properties.slug} x={model.px(feature.centroid[0])} y={model.py(feature.centroid[1])}
        textAnchor="middle" fontSize={compact ? 19 : 17} fontWeight={600} fill="var(--text-primary)"
        stroke="var(--map-label-outline)" strokeWidth={3} paintOrder="stroke" pointerEvents="none">
        {feature.properties.name}
      </text>
    ))}
   </svg>
  </div>
  <div className="flex flex-wrap gap-4 text-xs text-[var(--muted)] mt-2"><span className="inline-flex items-center gap-1"><i className="w-3 h-3 inline-block rounded-sm border" style={{background:'var(--map-fill)',borderColor:'var(--map-stroke)'}}/>{lang==='bn'?'জেলা':'District'}</span><span className="inline-flex items-center gap-1"><i className="w-3 h-3 inline-block rounded-sm" style={{background:'var(--accent)'}}/>{lang==='bn'?'জেলা নির্বাচন':'Selected'}</span><span>{lang==='bn'?'জেলায় ক্লিক করুন বা Tab + Enter ব্যবহার করুন':'Tap a district, or use Tab + Enter'}</span></div>
  {!compact&&<p className="text-[11px] text-[var(--muted)] mt-1">Boundaries: udit-001/india-maps-data (Census/LGD-derived), simplified; names normalized to the current 8 districts.</p>}
 </div>
}
