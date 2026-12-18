'use client';
import Link from 'next/link'; import {useEffect,useState} from 'react'; import {Search,Moon,Sun,Menu,X,User,Home,Newspaper,Briefcase,MapPin,CalendarDays,MessageCircle} from 'lucide-react'; import Logo,{LogoLockup} from './Logo'; import {t,type Lang} from '@/lib/i18n';
export default function Chrome({lang,children}:{lang:Lang,children:any}){
 const [dark,setDark]=useState(false); const [open,setOpen]=useState(false); const [l,setL]=useState<Lang>(lang);
 useEffect(()=>{document.documentElement.classList.toggle('dark',dark); document.documentElement.classList.toggle('lang-bn',l==='bn')},[dark,l]);
 const setLang=(v:Lang)=>{setL(v); document.cookie=`ti_lang=${v};path=/;max-age=31536000`; location.reload()};
 const links=[[t(l,'home'),'/'],[t(l,'news'),'/news'],[t(l,'districts'),'/districts'],[t(l,'jobs'),'/jobs'],[t(l,'calendar'),'/recruitment-calendar'],[t(l,'videos'),'/videos'],[t(l,'education'),'/education'],[t(l,'advertise'),'/advertisements'],[t(l,'ask'),'/ask-tripura-index']];
 return <div>
  <header className="sticky top-0 z-50 bg-white/90 dark:bg-[#08161E]/90 backdrop-blur border-b border-line">
   <div className="container-x flex items-center gap-3 py-3">
    <Link href="/" className="flex items-center gap-3 shrink-0" aria-label="Tripura Index home"><Logo size={40}/><span><b className="block leading-none text-lg text-primary dark:text-white">Tripura Index</b><small className="text-muted">{l==='bn'?'ত্রিপুরার প্রবেশদ্বার':'Your Gateway to Tripura.'}</small></span></Link>
    <nav aria-label="Primary" className="hidden xl:flex ml-4 gap-4 text-[13px] font-medium whitespace-nowrap">{links.slice(1).map(([x,h])=><Link key={h} href={h} className="hover:text-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary rounded">{x}</Link>)}</nav>
    <div className="ml-auto flex items-center gap-1 sm:gap-2">
     <Link href="/search" aria-label={t(l,'search')} className="p-2 rounded-full hover:bg-[#EEF4F3]"><Search size={20}/></Link>
     <button onClick={()=>setLang(l==='en'?'bn':'en')} aria-label="Switch language / ভাষা বদলান" className="text-sm font-bold border rounded-full px-3 py-1.5 focus-visible:ring-2 focus-visible:ring-secondary">{l==='en'?'বাংলা':'EN'}</button>
     <button onClick={()=>setDark(!dark)} aria-label="Toggle theme" className="p-2 rounded-full hover:bg-[#EEF4F3]">{dark?<Sun size={20}/>:<Moon size={20}/>}</button>
     <Link href="/account" aria-label={t(l,'account')} className="p-2 rounded-full hover:bg-[#EEF4F3] hidden sm:block"><User size={20}/></Link>
     <button className="xl:hidden p-2" onClick={()=>setOpen(!open)} aria-label="Menu">{open?<X/>:<Menu/>}</button>
    </div>
   </div>
   {open&&<nav aria-label="Mobile" className="xl:hidden container-x pb-4 grid gap-1">{links.map(([x,h])=><Link key={h} href={h} onClick={()=>setOpen(false)} className="py-2.5 border-b border-line font-medium">{x}</Link>)}<Link href="/explore-tripura" onClick={()=>setOpen(false)} className="py-2.5 border-b border-line font-medium">{t(l,'exploreMap')}</Link><Link href="/account" onClick={()=>setOpen(false)} className="py-2.5 font-medium">{t(l,'account')}</Link></nav>}
  </header>
  <main>{children}</main>
  <footer className="bg-primary text-white mt-16"><div className="container-x py-12 grid md:grid-cols-4 gap-8">
   <div><LogoLockup light height={104} align="start"/><p className="text-white/70 mt-3 text-sm">{l==='bn'?'ত্রিপুরার প্রবেশদ্বার। যাচাইকৃত খবর, চাকরি ও জেলার তথ্য — উৎসসহ, কখনো মনগড়া নয়।':'Your Gateway to Tripura. Verified news, jobs and district information — sourced, never fabricated.'}</p></div>
   <div><b>{t(l,'explore')}</b><ul className="mt-3 space-y-2 text-white/80 text-sm"><li><Link href="/news">{t(l,'news')}</Link></li><li><Link href="/jobs">{t(l,'jobs')}</Link></li><li><Link href="/recruitment-calendar">{t(l,'calendar')}</Link></li><li><Link href="/explore-tripura">{t(l,'exploreMap')}</Link></li></ul></div>
   <div><b>{l==='bn'?'আস্থা':'Trust'}</b><ul className="mt-3 space-y-2 text-white/80 text-sm"><li><Link href="/editorial-policy">{l==='bn'?'সম্পাদকীয় নীতি':'Editorial & source policy'}</Link></li><li><Link href="/ask-tripura-index">{t(l,'ask')}</Link></li><li><Link href="/advertisements">{t(l,'advertise')}</Link></li></ul></div>
   <div><b>{t(l,'newsletter')}</b><form action="/account" className="mt-3 flex gap-2"><input required type="email" placeholder="Email" aria-label="Email" className="input"/><button className="btn btn-teal">{l==='bn'?'সাবস্ক্রাইব':'Subscribe'}</button></form><p className="text-xs text-white/60 mt-2">{l==='bn'?'পছন্দ অ্যাকাউন্টে পরিচালনা করুন। স্প্যাম নয়।':'Manage preferences in your account. No spam.'}</p></div>
  </div><div className="border-t border-white/10 py-4 text-center text-sm text-white/60">© {new Date().getFullYear()} Tripura Index · tripuraindex.in · © OpenStreetMap contributors · District boundaries: india-maps-data</div></footer>
  <Link href="/ask-tripura-index" aria-label={t(l,'ask')} className="hidden md:inline-flex fixed bottom-6 right-6 z-50 items-center gap-2 bg-secondary text-white font-semibold rounded-full px-5 py-3 shadow-lg hover:bg-primary transition"><MessageCircle size={19}/>{t(l,'ask')}</Link>
  <nav aria-label="Mobile bottom" className="lg:hidden fixed bottom-0 inset-x-0 z-50 bg-white dark:bg-[#0B1F2A] border-t border-line grid grid-cols-5 text-[11px]">
   {[[<Home size={18}/>,t(l,'home'),'/'],[<Newspaper size={18}/>,t(l,'news'),'/news'],[<Briefcase size={18}/>,t(l,'jobs'),'/jobs'],[<MapPin size={18}/>,t(l,'districts'),'/districts'],[<CalendarDays size={18}/>,t(l,'calendar').split(' ')[0],'/recruitment-calendar']].map(([ic,x,h]:any)=><Link key={h} href={h} className="flex flex-col items-center py-2 gap-1">{ic}{x}</Link>)}
  </nav><div className="h-14 lg:hidden"/>
 </div>
}
