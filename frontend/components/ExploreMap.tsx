'use client';
import {useEffect,useRef,useState} from 'react'; import Link from 'next/link';
export default function ExploreMap({lang='en'}:{lang?:string}){
 const ref=useRef<HTMLDivElement>(null); const mapRef=useRef<any>(null); const layersRef=useRef<any>({});
 const [data,setData]=useState<any>(null); const [panel,setPanel]=useState<any>(null); const [on,setOn]=useState({news:true,jobs:true,advertisements:true,events:true});
 useEffect(()=>{ fetch((process.env.NEXT_PUBLIC_API_URL||'http://localhost:8000')+'/api/map/explore').then(r=>r.json()).then(setData).catch(()=>{}) },[]);
 useEffect(()=>{ let map:any;
  (async()=>{ if(!ref.current||!data) return; const L=(await import('leaflet')).default; await import('leaflet/dist/leaflet.css');
   if(!mapRef.current){
    map=L.map(ref.current).setView([23.9,91.9],8); mapRef.current=map;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap contributors'}).addTo(map);
    // District boundaries (verified GeoJSON)
    try{ const gj=await fetch('/tripura-districts.geojson').then(r=>r.json());
     const layer=L.geoJSON(gj,{style:{color:'#1E8E86',weight:2,fillColor:'#1E8E86',fillOpacity:0.08}}).addTo(map);
     layer.eachLayer((ly:any)=>{ ly.on('click',()=>{ const s=ly.feature.properties.slug; setPanel({kind:'district',slug:s,name:ly.feature.properties.name}); }); ly.bindTooltip(ly.feature.properties.name); });
     layersRef.current.boundaries=layer;
    }catch{}
   }
   map=mapRef.current;
   const mk=(kind:string,color:string,html:(x:any)=>string)=>{
    const g=L.layerGroup();
    (data[kind]||[]).forEach((x:any)=>{ if(!x.lat) return;
     const m=L.circleMarker([x.lat,x.lon],{radius:9,color:'#0B1F2A',weight:1.5,fillColor:color,fillOpacity:0.85}).addTo(g).bindPopup(html(x));
     m.on('click',()=>setPanel({kind:'item',item:x,type:kind})); });
    layersRef.current[kind]=g; if(on[kind]) g.addTo(map);
   };
   mk('news','#0B1F2A',(x:any)=>`<b>${x.title}</b><br/><a href="/news/${x.slug}">Read</a>`);
   mk('jobs','#1E8E86',(x:any)=>`<b>${x.title}</b><br/>${x.organization||''} · Deadline ${x.deadline||'Not specified'}`);
   mk('advertisements','#D97706',(x:any)=>`<b>Sponsored:</b> ${x.title}`);
   mk('events','#7C3AED',(x:any)=>`<b>${x.title}</b><br/>${x.venue||''}`);
  })();
  return ()=>{};
 },[data]);
 useEffect(()=>{ const map=mapRef.current; if(!map) return; Object.entries(layersRef.current).forEach(([k,g]:any)=>{ if(k==='boundaries') return; const active=(on as any)[k]; if(active&&!map.hasLayer(g)) g.addTo(map); if(!active&&map.hasLayer(g)) map.removeLayer(g); }); },[on]);
 function reset(){ const m=mapRef.current; if(m) m.setView([23.9,91.9],8); }
 const isBn=lang==='bn';
 return <div className="grid lg:grid-cols-[1fr_340px] gap-4">
  <div>
   <div className="flex flex-wrap gap-3 mb-3 text-sm">
    {Object.entries(on).map(([k,v]:any)=><label key={k} className="inline-flex gap-1.5 items-center border rounded-full px-3 py-1.5 capitalize"><input type="checkbox" checked={v} onChange={e=>setOn({...on,[k]:e.target.checked})}/>{isBn?{news:'খবর',jobs:'চাকরি',advertisements:'বিজ্ঞাপন',events:'অনুষ্ঠান'}[k as string]:k}</label>)}
    <button onClick={reset} className="border rounded-full px-3 py-1.5 font-semibold">{isBn?'রিসেট':'Reset view'}</button>
   </div>
   <div ref={ref} className="h-[480px] rounded-2xl overflow-hidden border" aria-label="Tripura explore map"/>
   <p className="text-xs text-muted mt-2">© OpenStreetMap contributors · {data?.note||''}</p>
   <div className="flex flex-wrap gap-3 text-xs mt-1"><span>⬤ {isBn?'খবর (জেলা কেন্দ্র)':'News (district centroid)'}</span><span className="text-secondary">⬤ {isBn?'চাকরি':'Jobs'}</span><span className="text-amber-600">⬤ {isBn?'স্পনসরড বিজ্ঞাপন':'Sponsored ads'}</span><span className="text-violet-600">⬤ {isBn?'অনুষ্ঠান':'Events'}</span></div>
  </div>
  <aside className="card p-5 h-fit lg:sticky lg:top-24 max-lg:fixed max-lg:inset-x-3 max-lg:bottom-16 max-lg:z-40 max-lg:max-h-[38vh] max-lg:overflow-auto" aria-live="polite">
   {!panel&&<><h2 className="font-bold">{isBn?'একটি জেলা বা মার্কার নির্বাচন করুন':'Select a district or marker'}</h2><p className="text-sm text-muted mt-2">{isBn?'বাউন্ডারি বা রঙিন বিন্দুতে ক্লিক করলে বিস্তারিত এখানে দেখাবে।':'Click a boundary or coloured dot for details here.'}</p></>}
   {panel?.kind==='district'&&<><h2 className="font-bold text-xl">{panel.name}</h2><p className="text-sm text-muted mt-1">{isBn?'জেলা ড্যাশবোর্ডে খবর, চাকরি, শিক্ষা ও বিজ্ঞাপন দেখুন।':'Open the district dashboard for news, jobs, education and ads.'}</p><Link href={`/districts/${panel.slug}`} className="btn btn-teal mt-4 text-sm">{isBn?'ড্যাশবোর্ড খুলুন':'Open dashboard'} →</Link></>}
   {panel?.kind==='item'&&<><span className="text-xs uppercase font-bold text-secondary">{panel.type}</span><h2 className="font-bold text-lg mt-1">{panel.item.title}</h2><p className="text-sm text-muted mt-1">{panel.item.publisher||panel.item.organization||panel.item.venue||''}</p><p className="text-sm mt-2 line-clamp-3">{panel.item.summary||panel.item.description||''}</p>{panel.type==='news'&&<Link href={`/news/${panel.item.slug}`} className="btn btn-teal mt-4 text-sm">Read →</Link>}{panel.type==='jobs'&&<><p className="text-sm mt-2"><b>Last date:</b> {panel.item.deadline||'Not specified in official notification'}</p><Link href={`/jobs/${panel.item.slug}`} className="btn btn-teal mt-3 text-sm">Job details →</Link></>}{panel.type==='advertisements'&&<><span className="border rounded-full px-2 py-1 text-xs">Sponsored</span><Link href={`/advertisements/${panel.item.slug}`} className="btn mt-3 text-sm block w-fit">View offer →</Link></>}</>}
  </aside>
 </div>
}
