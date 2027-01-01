'use client';
import {useEffect,useRef,useState} from 'react'; import Link from 'next/link';
import { LoadingRegion, MapCanvasPlaceholder } from './Skeleton';
import { useRemoteData } from '@/lib/useRemoteData';
export default function ExploreMap({lang='en'}:{lang?:string}){
 const ref=useRef<HTMLDivElement>(null); const mapRef=useRef<any>(null); const layersRef=useRef<any>({});
 const resource=useRemoteData<any>((((process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === 'development' ? 'http://localhost:8000' : '')).replace(/\/+$/, '')))+'/api/map/explore');
 const data=resource.data;
 const [panel,setPanel]=useState<any>(null); const [on,setOn]=useState({news:true,jobs:true,advertisements:true,events:true});
 const [mapReady,setMapReady]=useState(false); const [mapError,setMapError]=useState(false); const [attempt,setAttempt]=useState(0);
 useEffect(()=>{ if(!data) return;
  let map:any; let active=true; const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),20000);
  setMapReady(false); setMapError(false);
  (async()=>{ try {
   if(!ref.current) return; const L=(await import('leaflet')).default; await import('leaflet/dist/leaflet.css');
   const response=await fetch('/tripura-districts.geojson',{signal:controller.signal});
   if(!response.ok) throw new Error('Map unavailable');
   const gj=await response.json();
   if(!Array.isArray(gj.features)) throw new Error('Invalid map');
   if(!active) return;
    map=L.map(ref.current).setView([23.9,91.9],8); mapRef.current=map;
    L.tileLayer(process.env.NEXT_PUBLIC_MAP_TILE_URL||'https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap contributors'}).addTo(map);
    // District boundaries (verified GeoJSON)
     const layer=L.geoJSON(gj,{style:{color:'#b7361f',weight:2,fillColor:'#b7361f',fillOpacity:0.06}}).addTo(map);
     layer.eachLayer((ly:any)=>{ ly.on('click',()=>{ const s=ly.feature.properties.slug; setPanel({kind:'district',slug:s,name:ly.feature.properties.name}); }); ly.bindTooltip(ly.feature.properties.name); });
     layersRef.current.boundaries=layer;
   const mk=(kind:string,color:string,html:(x:any)=>string)=>{
    const g=L.layerGroup();
    (data[kind]||[]).forEach((x:any)=>{ if(!x.lat) return;
     const m=L.circleMarker([x.lat,x.lon],{radius:9,color:'#1D1D1F',weight:1.5,fillColor:color,fillOpacity:0.85}).addTo(g).bindPopup(html(x));
     m.on('click',()=>setPanel({kind:'item',item:x,type:kind})); });
    layersRef.current[kind]=g; if(on[kind]) g.addTo(map);
   };
   mk('news','#1D1D1F',(x:any)=>`<b>${x.title}</b><br/><a href="/news/${x.slug}">Read</a>`);
   mk('jobs','#b7361f',(x:any)=>`<b>${x.title}</b><br/>${x.organization||''} · Deadline ${x.deadline||'Not specified'}`);
   mk('advertisements','#7a5a2e',(x:any)=>`<b>Sponsored:</b> ${x.title}`);
   mk('events','#365f79',(x:any)=>`<b>${x.title}</b><br/>${x.venue||''}`);
   setMapReady(true);
  } catch {if(active){setMapError(true);setMapReady(false);map?.remove();map=undefined;mapRef.current=null;layersRef.current={}}} finally {clearTimeout(timeout)} })();
  return ()=>{active=false;clearTimeout(timeout);controller.abort();map?.remove();if(mapRef.current===map){mapRef.current=null;layersRef.current={}}};
 },[data,attempt]);
 useEffect(()=>{ const map=mapRef.current; if(!map||!mapReady) return; Object.entries(layersRef.current).forEach(([k,g]:any)=>{ if(k==='boundaries') return; const active=(on as any)[k]; if(active&&!map.hasLayer(g)) g.addTo(map); if(!active&&map.hasLayer(g)) map.removeLayer(g); }); },[on,mapReady]);
 function reset(){ const m=mapRef.current; if(m) m.setView([23.9,91.9],8); }
 const isBn=lang==='bn';
 return <div className="grid lg:grid-cols-[1fr_340px] gap-4">
  <div>
   <div className="flex flex-wrap gap-3 mb-3 text-sm">
    {Object.entries(on).map(([k,v]:any)=><label key={k} className="inline-flex gap-1.5 items-center border rounded-full px-3 py-1.5 capitalize"><input type="checkbox" checked={v} disabled={!mapReady} onChange={e=>setOn({...on,[k]:e.target.checked})}/>{isBn?{news:'খবর',jobs:'চাকরি',advertisements:'বিজ্ঞাপন',events:'অনুষ্ঠান'}[k as string]:k}</label>)}
    <button onClick={reset} disabled={!mapReady} className="border rounded-full px-3 py-1.5 font-semibold disabled:opacity-50">{isBn?'রিসেট':'Reset view'}</button>
   </div>
   <div className="relative isolate h-[480px] overflow-hidden rounded-2xl border border-[var(--rule)]">
    <div ref={ref} className="h-full" aria-label="Tripura explore map" />
    {resource.error||mapError?<div className="absolute inset-0 z-[500] grid place-content-center gap-4 bg-[var(--surface-soft)] p-6 text-center" role="alert"><p>{isBn?'মানচিত্র লোড করা যায়নি। আবার চেষ্টা করুন।':'Could not load the map. Please try again.'}</p><button onClick={()=>{if(resource.error) resource.reload();else setAttempt(value=>value+1)}} className="text-sm font-medium text-[var(--accent)] underline">{isBn?'আবার চেষ্টা করুন':'Retry'}</button></div>:(!mapReady||resource.loading)&&<LoadingRegion label={isBn?'ত্রিপুরা মানচিত্র লোড হচ্ছে…':'Loading Tripura explore map…'} className="absolute inset-0 z-[500] [&>div]:h-full"><MapCanvasPlaceholder className="h-full !rounded-none !border-0" /></LoadingRegion>}
   </div>
   <p className="text-xs text-[var(--muted)] mt-2">© OpenStreetMap contributors · {data?.note||''}</p>
   <div className="flex flex-wrap gap-3 text-xs mt-1"><span>⬤ {isBn?'খবর (জেলা কেন্দ্র)':'News (district centroid)'}</span><span className="text-[var(--accent)]">⬤ {isBn?'চাকরি':'Jobs'}</span><span className="text-[#7a5a2e]">⬤ {isBn?'স্পনসরড বিজ্ঞাপন':'Sponsored ads'}</span><span className="text-[#365f79]">⬤ {isBn?'অনুষ্ঠান':'Events'}</span></div>
  </div>
  <aside className="rounded-lg border border-line bg-white dark:border-slate-700 dark:bg-[#0E2633] p-5 h-fit lg:sticky lg:top-24 max-lg:fixed max-lg:inset-x-3 max-lg:bottom-16 max-lg:z-40 max-lg:max-h-[38vh] max-lg:overflow-auto" aria-live="polite">
   {!panel&&<><h2 className="font-semibold">{isBn?'একটি জেলা বা মার্কার নির্বাচন করুন':'Select a district or marker'}</h2><p className="text-sm text-[var(--muted)] mt-2">{isBn?'বাউন্ডারি বা রঙিন বিন্দুতে ক্লিক করলে বিস্তারিত এখানে দেখাবে।':'Click a boundary or coloured dot for details here.'}</p></>}
   {panel?.kind==='district'&&<><h2 className="font-semibold text-xl">{panel.name}</h2><p className="text-sm text-[var(--muted)] mt-1">{isBn?'জেলা ড্যাশবোর্ডে খবর, চাকরি, শিক্ষা ও বিজ্ঞাপন দেখুন।':'Open the district dashboard for news, jobs, education and ads.'}</p><Link href={`/districts/${panel.slug}`} className="btn btn-teal mt-4 text-sm">{isBn?'ড্যাশবোর্ড খুলুন':'Open dashboard'} →</Link></>}
   {panel?.kind==='item'&&<><span className="text-xs uppercase font-bold text-[var(--accent)]">{panel.type}</span><h2 className="font-semibold text-lg mt-1">{panel.item.title}</h2><p className="text-sm text-[var(--muted)] mt-1">{panel.item.publisher||panel.item.organization||panel.item.venue||''}</p><p className="text-sm mt-2 line-clamp-3">{panel.item.summary||panel.item.description||''}</p>{panel.type==='news'&&<Link href={`/news/${panel.item.slug}`} className="btn btn-teal mt-4 text-sm">Read →</Link>}{panel.type==='jobs'&&<><p className="text-sm mt-2"><b>Last date:</b> {panel.item.deadline||'Not specified in official notification'}</p><Link href={`/jobs/${panel.item.slug}`} className="btn btn-teal mt-3 text-sm">Job details →</Link></>}{panel.type==='advertisements'&&<><span className="border rounded-full px-2 py-1 text-xs">Sponsored</span><Link href={`/advertisements/${panel.item.slug}`} className="btn mt-3 text-sm block w-fit">View offer →</Link></>}</>}
  </aside>
 </div>
}
