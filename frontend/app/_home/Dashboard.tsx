'use client';

import {useEffect,useState,type KeyboardEvent} from 'react';
import Link from 'next/link';
import ArrowRight01Icon from '@hugeicons/core-free-icons/ArrowRight01Icon';
import BriefcaseBusinessIcon from '@hugeicons/core-free-icons/BriefcaseBusinessIcon';
import Calendar03Icon from '@hugeicons/core-free-icons/Calendar03Icon';
import FireIcon from '@hugeicons/core-free-icons/FireIcon';
import GraduationCapIcon from '@hugeicons/core-free-icons/GraduationCapIcon';
import LandmarkIcon from '@hugeicons/core-free-icons/LandmarkIcon';
import LaptopIcon from '@hugeicons/core-free-icons/LaptopIcon';
import UserMultipleIcon from '@hugeicons/core-free-icons/UserMultipleIcon';
import {fmtDate} from '@/lib/api';
import {useRemoteData} from '@/lib/useRemoteData';
import Icon from '@/components/Icon';
import {titleFor,type Item,type SectionProps} from './shared';
import styles from '../home.module.css';

type Job=Item&{organization?:string;job_type?:string;deadline?:string;vacancies?:number;categories?:string[];notice_type?:string;computed_status?:string};
type District = {slug:string;name:string;name_bn?:string};
const tabs=[['all','All jobs','সব চাকরি'],['tripura-government','Tripura govt','ত্রিপুরা সরকার'],['central-government','Central govt','কেন্দ্রীয় সরকার'],['private','Private & IT','বেসরকারি'],['district','District-wise','জেলা অনুযায়ী'],['updates','Admit cards & results','প্রবেশপত্র ও ফলাফল']] as const;

export function JobsPortal({items,lang}:SectionProps<Job>){
  const [selected,setSelected]=useState<string>('all');
  const [district,setDistrict]=useState('');
  const [retry,setRetry]=useState(0);
  const [remote,setRemote]=useState<{key:string;items:Job[];error:string}>({key:'',items:[],error:''});
  const bn=lang==='bn';
  const directory=useRemoteData<District[]>('/api/home/districts');
  const districts=Array.isArray(directory.data)?directory.data:[];
  const selectionKey=`${selected}:${district}:${retry}`;
  useEffect(()=>{
    if(selected==='all'||(selected==='district'&&!district)) return;
    const controller=new AbortController();let active=true;
    const query=new URLSearchParams();
    if(selected==='district'){if(district)query.set('district',district)}else query.set('category',selected);
    // Keep the current results visible while refreshing the same filter.
    const timeout=setTimeout(()=>{if(active){active=false;controller.abort();setRemote({key:selectionKey,items:[],error:'The request took too long. Please try again.'})}},20000);
    fetch(`/api/home/jobs?${query}`,{signal:controller.signal,cache:'no-store'}).then(response=>{if(!response.ok)throw new Error('Could not load notices. Please try again.');return response.json()}).then(rows=>{if(!Array.isArray(rows))throw new Error('Could not load notices.');if(active)setRemote({key:selectionKey,items:rows,error:''})}).catch(error=>{if(active)setRemote({key:selectionKey,items:[],error:error.message})}).finally(()=>clearTimeout(timeout));
    return()=>{active=false;clearTimeout(timeout);controller.abort()};
  },[selected,district,selectionKey]);
  const showAll=selected==='all'||(selected==='district'&&!district);
  const loading=!showAll&&remote.key!==selectionKey;
  const error=loading||showAll?'':remote.error;
  const visible=showAll?items:remote.key===selectionKey?remote.items:[];
  const query=showAll?'':selected==='district'?`?district=${encodeURIComponent(district)}`:selected==='updates'?'?category=results':`?category=${selected}`;
  function moveTab(event:KeyboardEvent<HTMLButtonElement>,index:number){
    const next=event.key==='ArrowRight'?(index+1)%tabs.length:event.key==='ArrowLeft'?(index+tabs.length-1)%tabs.length:event.key==='Home'?0:event.key==='End'?tabs.length-1:-1;
    if(next<0)return;event.preventDefault();setSelected(tabs[next][0]);event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('button')[next]?.focus();
  }
  return <section aria-labelledby="home-jobs-title">
    <div className={styles.portalHeading}><h2 id="home-jobs-title">{bn?'ত্রিপুরায় চাকরি':'Jobs in Tripura'}</h2><Link href="/jobs">{bn?'সব বিজ্ঞপ্তি':'All notices'}<Icon icon={ArrowRight01Icon} size={14}/></Link></div>
    <div role="tablist" aria-label={bn?'নিয়োগের বিভাগ':'Recruitment sectors'} className={styles.tabs}>{tabs.map(([id,en,bnLabel],index)=><button type="button" key={id} role="tab" id={`home-tab-${id}`} aria-controls="home-jobs-panel" aria-selected={selected===id} tabIndex={selected===id?0:-1} onKeyDown={event=>moveTab(event,index)} onClick={()=>setSelected(id)}>{bn?bnLabel:en}</button>)}</div>
    {selected==='district'&&<div className={styles.districtFilter}>
      <label htmlFor="home-job-district">{bn?'জেলা বাছুন':'Select district'}</label>
      <select id="home-job-district" value={district} onChange={event=>setDistrict(event.target.value)} className="input" disabled={!districts.length}>
        <option value="">{directory.loading?(bn?'জেলার তালিকা লোড হচ্ছে…':'Loading districts…'):(bn?'সব জেলা':'All districts')}</option>
        {districts.map(option=><option key={option.slug} value={option.slug}>{bn&&option.name_bn?option.name_bn:option.name}</option>)}
      </select>
      {directory.error&&<span role="status">{bn?'জেলার তালিকা লোড হয়নি।':'Couldn’t load districts.'}{' '}
        <button type="button" onClick={directory.reload} className="underline">{bn?'আবার চেষ্টা করুন':'Retry'}</button>
      </span>}
    </div>}
    <div role="tabpanel" id="home-jobs-panel" aria-labelledby={`home-tab-${selected}`} aria-busy={loading}>
      {loading&&<p role="status" className={styles.empty}>{bn?'বিজ্ঞপ্তি লোড হচ্ছে…':'Loading notices…'}</p>}
      {error&&<div role="alert" className={styles.empty}>{bn?'বিজ্ঞপ্তি লোড করা যায়নি।':error} <button type="button" onClick={()=>setRetry(value=>value+1)} className="underline">{bn?'আবার চেষ্টা করুন':'Retry'}</button></div>}
      <div className={styles.jobCards}>{visible.slice(0,4).map(job=>{
        const JobIcon=job.categories?.includes('teaching')?GraduationCapIcon:job.job_type==='private'?LaptopIcon:job.categories?.includes('tripura-government')?LandmarkIcon:BriefcaseBusinessIcon;
        const update=['result','admit-card'].includes(job.notice_type||'');
        return <Link href={`/jobs/${job.slug}`} key={job.id} className={styles.jobCard}><span className={styles.jobIcon}><Icon icon={JobIcon} size={18}/></span><h3>{titleFor(job,lang)}</h3><p>{job.organization|| (bn?'মূল বিজ্ঞপ্তি দেখুন':'See official notice')}</p><div className={styles.jobFacts}>
          {typeof job.vacancies==='number'&&<span><Icon icon={UserMultipleIcon} size={13}/>{new Intl.NumberFormat(bn?'bn-IN':'en-IN').format(job.vacancies)} {bn?'পদ':'posts'}</span>}
          <span><Icon icon={Calendar03Icon} size={13}/>{update?(job.notice_type==='result'?(bn?'ফলাফল':'Result'):(bn?'প্রবেশপত্র':'Admit card')):job.computed_status==='closed'?(bn?'আবেদন বন্ধ':'Applications closed'):job.deadline?`${bn?'শেষ তারিখ:':'Last date:'} ${fmtDate(job.deadline)}`:(bn?'শেষ তারিখ উল্লেখ নেই':'Deadline not specified')}</span>
        </div></Link>;
      })}</div>
      {!visible.length&&!loading&&!error&&<p className={styles.empty}>{bn?'এই বিভাগে কোনো বিজ্ঞপ্তি পাওয়া যায়নি।':'No notices in this selection yet.'}</p>}
    </div>
    <p className={styles.portalNote}><Link href={`/jobs${query}#job-listings`}>{selected==='updates'?(bn?'ফলাফল দেখুন':'Browse results'):(bn?'সম্পূর্ণ তালিকা দেখুন':'Browse the full list')} <Icon icon={ArrowRight01Icon} size={12}/></Link>{selected==='updates'&&<> · <Link href="/jobs?category=admit-cards">{bn?'প্রবেশপত্র':'Admit cards'}</Link></>}</p>
  </section>;
}
export function JobAlerts({items,lang}:SectionProps<{items:Job[];total:number}>){
  const data=items[0];const bn=lang==='bn';
  return <section className={`${styles.panel} ${styles.alerts}`} aria-labelledby="job-alerts-title"><h2 id="job-alerts-title" className={styles.alertBadge}><Icon icon={FireIcon} size={15}/>{bn?'চাকরির আপডেট':'Hot job alerts'}</h2>
    <ul className={styles.alertList}>{(data?.items||[]).slice(0,4).map(job=><li key={job.id}><Link href={`/jobs/${job.slug}`}><h3>{titleFor(job,lang)}</h3></Link>{job.deadline&&<p><span>{bn?'আবেদন চলছে':'Apply now'}</span> · {bn?'শেষ তারিখ:':'Last date:'} {fmtDate(job.deadline)}</p>}</li>)}</ul>
    {!data?.items?.length&&<p className={styles.empty}>{bn?'এই মুহূর্তে যাচাইকৃত সক্রিয় আবেদন নেই।':'No verified active applications right now.'}</p>}
    <Link href="/jobs?active=1" className={styles.alertAction}>{bn?'সক্রিয় বিজ্ঞপ্তি দেখুন':'View active notices'}{typeof data?.total==='number'&&<span>({new Intl.NumberFormat(bn?'bn-IN':'en-IN').format(data.total)})</span>}<Icon icon={ArrowRight01Icon} size={15}/></Link>
  </section>;
}
