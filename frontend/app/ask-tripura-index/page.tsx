'use client';
import {useEffect,useRef,useState} from 'react'; import Link from 'next/link'; import {Send,Copy,Share2,Trash2,ExternalLink,User,Bot} from 'lucide-react';
type Msg={role:string,content:string,sources?:any[]};
export default function Page(){
 const [msgs,setMsgs]=useState<Msg[]>([]); const [q,setQ]=useState(''); const [busy,setBusy]=useState(false); const [conv,setConv]=useState<string|null>(null); const bottom=useRef<HTMLDivElement>(null);
 const bn=typeof document!=='undefined'&&document.cookie.includes('ti_lang=bn');
 useEffect(()=>{ bottom.current?.scrollIntoView({behavior:'smooth'}) },[msgs,busy]);
 const samples=bn?["পশ্চিম ত্রিপুরায় সর্বশেষ খবর কী?","কোন সরকারি চাকরিতে আবেদন চলছে?","স্নাতকদের জন্য কোন চাকরি আছে?","আসন্ন নিয়োগ ডেডলাইনগুলো দেখান","TBSE-এর সর্বশেষ আপডেট কী?"]:["What are the latest important news updates in Tripura?","Which government jobs are currently open?","Which vacancies are available for graduates?","Show upcoming recruitment deadlines","What is the latest TBSE update?","Show latest jobs in West Tripura"];
 async function send(text?:string){ const question=(text||q).trim(); if(!question||busy) return; setQ(''); setBusy(true); setMsgs(m=>[...m,{role:'user',content:question},{role:'assistant',content:'…'}]);
  const tok=localStorage.getItem('ti_token')||sessionStorage.getItem('ti_token');
  try{
   const r=await fetch((process.env.NEXT_PUBLIC_API_URL||'http://localhost:8000')+'/api/ask/stream',{method:'POST',headers:{'Content-Type':'application/json',...(tok?{Authorization:'Bearer '+tok}:{})},body:JSON.stringify({q:question,lang:bn?'bn':'en',conversation_id:conv})});
   if(!r.ok||!r.body) throw new Error('stream unavailable');
   const reader=r.body.getReader(); const dec=new TextDecoder(); let acc=''; let srcs:any[]=[];
   while(true){ const {done,value}=await reader.read(); if(done) break; const chunk=dec.decode(value);
    chunk.split('\n').forEach(line=>{ if(!line.startsWith('data:')) return; const d=line.slice(5).trim(); if(d==='[DONE]') return; try{ const j=JSON.parse(d); if(j.sources) srcs=j.sources; if(j.token) acc+=j.token; }catch{} });
    setMsgs(m=>{ const c=[...m]; c[c.length-1]={role:'assistant',content:acc||'…',sources:srcs}; return c; }); }
   // persist conversation id via a normal ask metadata fetch is handled server-side on /api/ask; stream is stateless display
  }catch{
   try{ const r=await fetch((process.env.NEXT_PUBLIC_API_URL||'http://localhost:8000')+'/api/ask',{method:'POST',headers:{'Content-Type':'application/json',...(tok?{Authorization:'Bearer '+tok}:{})},body:JSON.stringify({q:question,lang:bn?'bn':'en',conversation_id:conv})}); const j=await r.json(); setConv(j.conversation_id||conv); setMsgs(m=>{const c=[...m]; c[c.length-1]={role:'assistant',content:j.answer,sources:j.sources}; return c}); }
   catch{ setMsgs(m=>{const c=[...m]; c[c.length-1]={role:'assistant',content:bn?'সহকারী এখন উপলব্ধ নেই।':'The assistant is unavailable right now. Please browse News, Jobs or Districts.'}; return c}); }
  }
  setBusy(false); }
 function copy(t:string){ navigator.clipboard?.writeText(t) }
 function share(t:string){ if(navigator.share) navigator.share({text:t}); else copy(t) }
 return <div className="container-x py-8 max-w-4xl">
  <div className="flex items-start justify-between gap-3 flex-wrap"><div><h1 className="text-3xl md:text-4xl font-extrabold">{bn?'ত্রিপুরা ইনডেক্সকে জিজ্ঞাসা করুন':'Ask Tripura Index'}</h1><p className="text-muted mt-2 text-sm md:text-base">{bn?'উত্তর যাচাইকৃত ডাটাবেস থেকে আসে, উৎস লিংকসহ। তথ্য না থাকলে তৈরি করা হয় না।':'Answers come from the verified database with source links. Nothing is invented when data is missing.'}</p></div>
  <button onClick={()=>{setMsgs([]);setConv(null)}} className="btn text-sm !bg-white !text-primary border"><Trash2 size={15}/>{bn?'নতুন কথোপকথন':'New conversation'}</button></div>
  <div className="flex flex-wrap gap-2 mt-5">{samples.map(s=><button key={s} onClick={()=>send(s)} className="border rounded-full px-3 py-1.5 text-sm hover:border-secondary">{s}</button>)}</div>
  <div className="mt-6 space-y-4 min-h-[300px]" aria-live="polite">
   {!msgs.length&&<div className="card p-8 text-center text-muted"><Bot className="mx-auto text-secondary mb-2" size={32}/>{bn?'কিছু জিজ্ঞাসা করুন — চাকরি, খবর, জেলা বা ডেডলাইন সম্পর্কে।':'Ask about jobs, news, districts or deadlines.'}</div>}
   {msgs.map((m,i)=><div key={i} className={m.role==='user'?'flex justify-end gap-2':'flex gap-2'}>
    {m.role!=='user'&&<span className="w-8 h-8 rounded-full bg-secondary text-white grid place-items-center shrink-0"><Bot size={17}/></span>}
    <div className={m.role==='user'?'bg-primary text-white rounded-2xl rounded-br-md px-4 py-3 max-w-[85%] whitespace-pre-line':'card p-4 max-w-[92%] whitespace-pre-line leading-relaxed'}>
     <p className="text-[15px]">{m.content}</p>
     {m.sources&&m.sources.length>0&&<div className="mt-3 pt-3 border-t border-line space-y-2">{m.sources.map((s:any,k:number)=><a key={k} href={s.url.startsWith('http')?s.url:s.url} className="flex justify-between gap-2 text-sm hover:text-secondary" target={s.url.startsWith('http')?'_blank':undefined}><span><b className="capitalize text-secondary text-xs">{s.type}</b> {s.title}<small className="block text-muted">{s.meta}</small></span><ExternalLink size={14} className="shrink-0 mt-1"/></a>)}</div>}
     {m.role==='assistant'&&m.content.length>2&&m.content!=='… '&&<div className="flex gap-2 mt-3"><button onClick={()=>copy(m.content)} className="text-xs inline-flex gap-1 items-center border rounded-full px-2.5 py-1"><Copy size={13}/>{bn?'কপি':'Copy'}</button><button onClick={()=>share(m.content)} className="text-xs inline-flex gap-1 items-center border rounded-full px-2.5 py-1"><Share2 size={13}/>{bn?'শেয়ার':'Share'}</button></div>}
    </div>{m.role==='user'&&<span className="w-8 h-8 rounded-full bg-[#EEF4F3] grid place-items-center shrink-0"><User size={17}/></span>}
   </div>)}
   <div ref={bottom}/>
  </div>
  <form onSubmit={e=>{e.preventDefault();send()}} className="sticky bottom-16 lg:bottom-4 mt-6 flex gap-2 bg-white dark:bg-[#0E2633] border border-line rounded-full p-1.5 shadow-lg">
   <input value={q} onChange={e=>setQ(e.target.value)} placeholder={bn?'জিজ্ঞাসা করুন…':'Ask anything about Tripura…'} aria-label="Question" className="flex-1 outline-none bg-transparent px-3"/>
   <button disabled={busy||!q.trim()} className="btn btn-teal !rounded-full" aria-label="Send"><Send size={17}/><span className="hidden sm:inline">{bn?'পাঠান':'Send'}</span></button>
  </form>
  <p className="text-xs text-muted mt-3">{bn?'উত্তর সর্বজনীন প্রকাশিত রেকর্ড থেকে আসে। আবেদনের আগে অফিসিয়াল বিজ্ঞপ্তি যাচাই করুন।':'Answers use published records only. Always confirm in the official notification before applying.'} · <Link href="/editorial-policy" className="text-secondary">Methodology</Link></p>
 </div>
}
