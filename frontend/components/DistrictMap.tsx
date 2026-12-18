'use client';
import {useEffect,useMemo,useState} from 'react'; import {useRouter} from 'next/navigation'; import {Search,RotateCcw} from 'lucide-react';
type Props={selected?:string;lang?:string;compact?:boolean};
export default function DistrictMap({selected,lang='en',compact=false}:Props){
 const router=useRouter(); const [fc,setFc]=useState<any>(null); const [hover,setHover]=useState<any>(null); const [q,setQ]=useState(''); const [zoom,setZoom]=useState(1);
 useEffect(()=>{ fetch('/tripura-districts.geojson').then(r=>r.json()).then(setFc).catch(()=>{}) },[]);
 const model=useMemo(()=>{ if(!fc) return null;
  let minx=1e9,miny=1e9,maxx=-1e9,maxy=-1e9;
  const feats=fc.features.map((f:any)=>{ const rings=f.geometry.type==='Polygon'?f.geometry.coordinates:[];
   let cx=0,cy=0,n=0; const paths:string[]=[];
   rings.forEach((ring:any)=>{ const pts=ring.map(([lon,lat]:any)=>{ n++; cx+=lon; cy+=lat; minx=Math.min(minx,lon); maxx=Math.max(maxx,lon); miny=Math.min(miny,lat); maxy=Math.max(maxy,lat); return [lon,lat]; });
    paths.push(pts); });
   return {...f,paths,centroid:n?[cx/n,cy/n]:[91.8,23.9]}; });
  const W=820,H=640,pad=18; const sx=(W-padding()*2)/((maxx-minx)||1), sy=(H-pad*2)/((maxy-miny)||1), s=Math.min(sx,sy);
  function padding(){return pad}
  const px=(lon:number)=>pad+(lon-minx)*s, py=(lat:number)=>H-pad-(lat-miny)*s;
  return {feats,W,H,px,py};
 },[fc]);
 if(!model) return <div className="card p-8 text-center text-muted">Loading Tripura map…</div>;
 const match=model.feats.find((f:any)=>f.properties.slug===selected);
 return <div>
  <div className="flex flex-wrap gap-2 items-center mb-3">
   <label className="flex items-center gap-2 border rounded-full px-3 py-1.5 bg-white dark:bg-transparent flex-1 min-w-[180px]"><Search size={16}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder={lang==='bn'?'জেলা খুঁজুন':'Search district'} aria-label="Search district" className="outline-none bg-transparent w-full text-sm"/></label>
   <button onClick={()=>setZoom(z=>Math.min(2,z+0.4))} className="border rounded-full px-3 py-1.5 text-sm font-semibold" aria-label="Zoom in">+</button>
   <button onClick={()=>setZoom(z=>Math.max(0.6,z-0.4))} className="border rounded-full px-3 py-1.5 text-sm font-semibold" aria-label="Zoom out">−</button>
   <button onClick={()=>setZoom(1)} className="border rounded-full px-3 py-1.5 text-sm inline-flex items-center gap-1"><RotateCcw size={14}/>{lang==='bn'?'রিসেট':'Reset'}</button>
  </div>
  {q&&<div className="flex flex-wrap gap-2 mb-3">{model.feats.filter((f:any)=>f.properties.name.toLowerCase().includes(q.toLowerCase())).map((f:any)=><button key={f.properties.slug} onClick={()=>router.push(`/districts/${f.properties.slug}`)} className="border rounded-full px-3 py-1 text-sm hover:border-secondary">{f.properties.name}</button>)}</div>}
  <div className="relative" style={{transform:`scale(${zoom})`,transformOrigin:'top center'}}>
   <svg viewBox={`0 0 ${model.W} ${model.H}`} role="group" aria-label="Interactive map of Tripura districts" className="w-full h-auto select-none">
    {model.feats.map((f:any)=>{ const sel=f.properties.slug===selected; const paths=f.paths.map((ring:any[])=>`M${ring.map(([lon,lat]:any)=>`${model.px(lon).toFixed(1)},${model.py(lat).toFixed(1)}`).join(' L')} Z`).join(' ');
     return <g key={f.properties.slug}>
      <path d={paths} tabIndex={0} role="button" aria-label={`${f.properties.name} district`} fill={sel?'#1E8E86':hover===f.properties.slug?'#BFE6E0':'#E4F0EE'} stroke={sel?'#0B1F2A':'#5FA8A0'} strokeWidth={sel?2.2:1.2}
       className="cursor-pointer outline-none focus:stroke-[#0B1F2A] focus:stroke-[2.5px] transition-colors"
       onMouseEnter={()=>setHover(f.properties.slug)} onMouseLeave={()=>setHover(null)} onFocus={()=>setHover(f.properties.slug)} onBlur={()=>setHover(null)}
       onClick={()=>router.push(`/districts/${f.properties.slug}`)} onKeyDown={(e:any)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();router.push(`/districts/${f.properties.slug}`)}}}>
       <title>{f.properties.name}</title></path>
      <text x={model.px(f.centroid[0])} y={model.py(f.centroid[1])} textAnchor="middle" fontSize={compact?15:17} fontWeight={sel?700:600} fill={sel?'#0B1F2A':'#0B1F2A'} pointerEvents="none">{f.properties.name}</text>
     </g>})}
   </svg>
  </div>
  <div className="flex flex-wrap gap-4 text-xs text-muted mt-2"><span className="inline-flex items-center gap-1"><i className="w-3 h-3 inline-block rounded-sm border" style={{background:'#E4F0EE',borderColor:'#5FA8A0'}}/>{lang==='bn'?'জেলা':'District'}</span><span className="inline-flex items-center gap-1"><i className="w-3 h-3 inline-block rounded-sm" style={{background:'#1E8E86'}}/>{lang==='bn'?'নির্বাচিত':'Selected'}</span><span>{lang==='bn'?'জেলায় ক্লিক করুন বা Tab + Enter ব্যবহার করুন':'Tap a district, or use Tab + Enter'}</span></div>
  {hover&&<p className="text-sm font-semibold mt-2 text-secondary">{model.feats.find((f:any)=>f.properties.slug===hover)?.properties.name} →</p>}
  {!compact&&<p className="text-[11px] text-muted mt-1">Boundaries: udit-001/india-maps-data (Census/LGD-derived), simplified; names normalized to the current 8 districts.</p>}
 </div>
}
