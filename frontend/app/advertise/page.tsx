'use client'; import {useState} from 'react';
export default function Page(){ const [msg,setMsg]=useState(''); const [form,setForm]=useState<any>({});
 function set(k:string){return (e:any)=>setForm({...form,[k]:e.target.value})}
 async function submit(e:any){ e.preventDefault(); const tok=localStorage.getItem('ti_token')||sessionStorage.getItem('ti_token'); if(!tok){ setMsg('Please login first (top-right Account → Register), then submit your advertisement.'); return; }
  const r=await fetch((process.env.NEXT_PUBLIC_API_URL||'http://localhost:8000')+'/api/advertise/submit',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+tok},body:JSON.stringify(form)}); const j=await r.json().catch(()=>({})); setMsg(r.ok?`Submitted for moderation ✓ Slug: ${j.slug}. You will see it published after approval.`:'Submission failed — please check fields / login.'); }
 return <div className="container-x py-10 max-w-3xl"><h1 className="text-4xl font-extrabold">Advertise in Tripura</h1><p className="text-muted mt-2">Reach Tripura audiences. Plans: <b>Free basic listing, Standard, Featured, Premium</b> — pricing is configured in the admin dashboard (not hardcoded). Manual payment verification for v1. All ads are moderated and labelled Sponsored.</p>
 <div className="grid md:grid-cols-3 gap-3 my-6">{[['Free','Basic listing'],['Standard','Homepage / sidebar placement'],['Featured / Premium','Featured placements + longer duration']].map(([p,d])=><div key={p} className="card p-4"><b>{p}</b><p className="text-sm text-muted">{d}</p></div>)}</div>
 <form onSubmit={submit} className="card p-6 grid gap-3">
  <label>Business name<input required onChange={set('business_name')} className="input mt-1"/></label>
  <label>Advertisement title<input required onChange={set('title')} className="input mt-1"/></label>
  <label>Description<textarea onChange={set('description')} className="input mt-1" rows={4}/></label>
  <label>Category<select onChange={set('category')} className="input mt-1">{["Education and coaching","Local businesses","Public events","Training programmes","Services","Employment promotions","Tourism promotions","Retail shops","Hospitals and clinics","Other"].map(c=><option key={c}>{c}</option>)}</select></label>
  <div className="grid md:grid-cols-2 gap-3"><label>District<select onChange={set('district_slug')} className="input mt-1"><option value="">Select</option>{['west-tripura','sepahijala','gomati','south-tripura','khowai','dhalai','unakoti','north-tripura'].map(d=><option key={d} value={d}>{d.replaceAll('-',' ')}</option>)}</select></label><label>Locality<input onChange={set('locality')} className="input mt-1"/></label></div>
  <label>Banner image URL<input onChange={set('image_url')} placeholder="https://… (upload via owner dashboard or paste hosted URL)" className="input mt-1"/></label>
  <label>Offer<input onChange={set('offer')} className="input mt-1"/></label>
  <div className="grid md:grid-cols-2 gap-3"><label>Valid from<input type="date" onChange={set('valid_from')} className="input mt-1"/></label><label>Valid to<input type="date" onChange={set('valid_to')} className="input mt-1"/></label></div>
  <div className="grid md:grid-cols-2 gap-3"><label>Website / link<input onChange={set('link_url')} className="input mt-1"/></label><label>Phone<input onChange={set('phone')} className="input mt-1"/></label></div>
  <label>Plan<select onChange={set('plan')} className="input mt-1"><option value="free">Free basic</option><option value="standard">Standard</option><option value="featured">Featured</option><option value="premium">Premium</option></select></label>
  <button className="btn btn-teal">Submit for approval</button>{msg&&<p className="text-sm mt-2">{msg}</p>}
 </form></div> }
