'use client';

import {useEffect,useState,type KeyboardEvent} from 'react';
import Link from 'next/link';
import {ArrowRight,BriefcaseBusiness,CalendarDays,Flame,GraduationCap,Landmark,MapPin,Monitor,Users} from 'lucide-react';
import {fmtDate} from '@/lib/api';
import {titleFor,type Item,type SectionProps} from './shared';
import styles from '../home.module.css';

type Job=Item&{organization?:string;job_type?:string;deadline?:string;vacancies?:number;categories?:string[];notice_type?:string;computed_status?:string;district_slug?:string};
const tabs=[['all','All jobs','সব চাকরি'],['tripura-government','Tripura govt','ত্রিপুরা সরকার'],['central-government','Central govt','কেন্দ্রীয় সরকার'],['private','Private & IT','বেসরকারি'],['district','District-wise','জেলা অনুযায়ী'],['updates','Admit cards & results','প্রবেশপত্র ও ফলাফল']] as const;

export function JobsPortal({items,lang}:SectionProps<Job>){
  const [selected,setSelected]=useState<string>('all');
  const [district,setDistrict]=useState('');
  const [retry,setRetry]=useState(0);
  const [remote,setRemote]=useState<{key:string;items:Job[];error:string}>({key:'',items:[],error:''});
  const bn=lang==='bn';
  const districts=[...new Set(items.map(item=>item.district_slug).filter(Boolean))] as string[];
  const selectionKey=`${selected}:${district}:${retry}`;
  useEffect(()=>{
    if(selected==='all') return;
    const controller=new AbortController();let active=true;
    const query=new URLSearchParams();
    if(selected==='district'){if(district)query.set('district',district)}else query.set('category',selected);
    // Keep the current results visible while refreshing the same filter.
    const timeout=setTimeout(()=>{if(active){active=false;controller.abort();setRemote({key:selectionKey,items:[],error:'The request took too long. Please try again.'})}},20000);
    fetch(`/api/home/jobs?${query}`,{signal:controller.signal,cache:'no-store'}).then(response=>{if(!response.ok)throw new Error('Could not load notices. Please try again.');return response.json()}).then(rows=>{if(!Array.isArray(rows))throw new Error('Could not load notices.');if(active)setRemote({key:selectionKey,items:rows,error:''})}).catch(error=>{if(active)setRemote({key:selectionKey,items:[],error:error.message})}).finally(()=>clearTimeout(timeout));
    return()=>{active=false;clearTimeout(timeout);controller.abort()};
  },[selected,district,selectionKey,items]);
  const loading=selected!=='all'&&remote.key!==selectionKey;
  const error=loading||selected==='all'?'':remote.error;
  const visible=selected==='all'?items:remote.key===selectionKey?remote.items:[];
  const query=selected==='all'?'':selected==='district'?`?district=${district}`:selected==='updates'?'?category=results':`?category=${selected}`;
  function moveTab(event:KeyboardEvent<HTMLButtonElement>,index:number){
    const next=event.key==='ArrowRight'?(index+1)%tabs.length:event.key==='ArrowLeft'?(index+tabs.length-1)%tabs.length:event.key==='Home'?0:event.key==='End'?tabs.length-1:-1;
    if(next<0)return;event.preventDefault();setSelected(tabs[next][0]);event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('button')[next]?.focus();
  }
  return <section aria-labelledby="home-jobs-title">
    <div className={styles.portalHeading}><h2 id="home-jobs-title">{bn?'ত্রিপুরায় চাকরি':'Jobs in Tripura'}</h2><Link href="/jobs">{bn?'সব বিজ্ঞপ্তি':'All notices'}<ArrowRight size={15}/></Link></div>
    <div role="tablist" aria-label={bn?'নিয়োগের বিভাগ':'Recruitment sectors'} className={styles.tabs}>{tabs.map(([id,en,bnLabel],index)=><button type="button" key={id} role="tab" id={`home-tab-${id}`} aria-controls="home-jobs-panel" aria-selected={selected===id} tabIndex={selected===id?0:-1} onKeyDown={event=>moveTab(event,index)} onClick={()=>setSelected(id)}>{bn?bnLabel:en}</button>)}</div>
    {selected==='district'&&<label className={styles.districtFilter}>{bn?'জেলা বাছুন':'Select district'}<select value={district} onChange={event=>setDistrict(event.target.value)} className="input"><option value="">{bn?'সব জেলা':'All districts'}</option>{districts.map(slug=><option key={slug} value={slug}>{slug.replaceAll('-',' ')}</option>)}</select></label>}
    <div role="tabpanel" id="home-jobs-panel" aria-labelledby={`home-tab-${selected}`} aria-busy={loading}>
      {loading&&<p role="status" className={styles.empty}>{bn?'বিজ্ঞপ্তি লোড হচ্ছে…':'Loading notices…'}</p>}
      {error&&<div role="alert" className={styles.empty}>{bn?'বিজ্ঞপ্তি লোড করা যায়নি।':error} <button type="button" onClick={()=>setRetry(value=>value+1)} className="underline">{bn?'আবার চেষ্টা করুন':'Retry'}</button></div>}
      <div className={styles.jobCards}>{visible.slice(0,4).map(job=>{
        const Icon=job.categories?.includes('teaching')?GraduationCap:job.job_type==='private'?Monitor:job.categories?.includes('tripura-government')?Landmark:BriefcaseBusiness;
        const update=['result','admit-card'].includes(job.notice_type||'');
        return <Link href={`/jobs/${job.slug}`} key={job.id} className={styles.jobCard}><span className={styles.jobIcon}><Icon size={25}/></span><h3>{titleFor(job,lang)}</h3><p>{job.organization|| (bn?'মূল বিজ্ঞপ্তি দেখুন':'See official notice')}</p><div className={styles.jobFacts}>
          {typeof job.vacancies==='number'&&<span><Users size={14}/>{new Intl.NumberFormat(bn?'bn-IN':'en-IN').format(job.vacancies)} {bn?'পদ':'posts'}</span>}
          <span><CalendarDays size={14}/>{update?(job.notice_type==='result'?(bn?'ফলাফল':'Result'):(bn?'প্রবেশপত্র':'Admit card')):job.computed_status==='closed'?(bn?'আবেদন বন্ধ':'Applications closed'):job.deadline?`${bn?'শেষ তারিখ:':'Last date:'} ${fmtDate(job.deadline)}`:(bn?'শেষ তারিখ উল্লেখ নেই':'Deadline not specified')}</span>
        </div></Link>;
      })}</div>
      {!visible.length&&!loading&&!error&&<p className={styles.empty}>{bn?'এই বিভাগে কোনো বিজ্ঞপ্তি পাওয়া যায়নি।':'No notices in this selection yet.'}</p>}
    </div>
    <p className={styles.portalNote}><Link href={`/jobs${query}#job-listings`}>{selected==='updates'?(bn?'ফলাফল দেখুন':'Browse results'):(bn?'সম্পূর্ণ তালিকা দেখুন':'Browse the full list')} <ArrowRight size={13}/></Link>{selected==='updates'&&<> · <Link href="/jobs?category=admit-cards">{bn?'প্রবেশপত্র':'Admit cards'}</Link></>}</p>
  </section>;
}

export function JobAlerts({items,lang}:SectionProps<{items:Job[];total:number}>){
  const data=items[0];const bn=lang==='bn';
  return <section className={`${styles.panel} ${styles.alerts}`} aria-labelledby="job-alerts-title"><h2 id="job-alerts-title" className={styles.alertBadge}><Flame size={18}/>{bn?'চাকরির আপডেট':'Hot job alerts'}</h2>
    <ul className={styles.alertList}>{(data?.items||[]).slice(0,4).map(job=><li key={job.id}><Link href={`/jobs/${job.slug}`}><h3>{titleFor(job,lang)}</h3></Link>{job.deadline&&<p><span>{bn?'আবেদন চলছে':'Apply now'}</span> · {bn?'শেষ তারিখ:':'Last date:'} {fmtDate(job.deadline)}</p>}</li>)}</ul>
    {!data?.items?.length&&<p className={styles.empty}>{bn?'এই মুহূর্তে যাচাইকৃত সক্রিয় আবেদন নেই।':'No verified active applications right now.'}</p>}
    <Link href="/jobs?active=1" className={styles.alertAction}>{bn?'সক্রিয় বিজ্ঞপ্তি দেখুন':'View active notices'}{typeof data?.total==='number'&&<span>({new Intl.NumberFormat(bn?'bn-IN':'en-IN').format(data.total)})</span>}<ArrowRight size={17}/></Link>
  </section>;
}

export function DistrictLinks({items,lang}:SectionProps<{id:string;slug:string;name:string;name_bn?:string}>){
  const bn=lang==='bn';
  return <nav className={styles.shortcutRow} aria-label={bn?'জেলার লিংক':'District quick links'}>
    <span id="district-quick-title"><MapPin size={20} aria-hidden/>{bn?'জেলা':'Districts'}</span>
    {items.map(district=>(
      <Link className={styles.districtLink} key={district.id} href={`/districts/${district.slug}`}>
        {bn&&district.name_bn?district.name_bn:district.name}
      </Link>
    ))}
    <Link href="/districts" className={styles.exploreLink}>
      {bn?'জেলার মানচিত্র':'District map'}<ArrowRight size={14} aria-hidden/>
    </Link>
  </nav>;
}
