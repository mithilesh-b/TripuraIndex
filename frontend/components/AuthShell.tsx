'use client';
import {useEffect,useState} from 'react'; import Link from 'next/link'; import {Check,Bell,Bookmark,Globe2} from 'lucide-react'; import {LogoMark} from './Logo'; import {AUTH_STRINGS} from '@/lib/auth';
export default function AuthShell({title,subtitle,children,switchText,switchHref,switchLabel}:{title:string,subtitle:string,children:any,switchText:string,switchHref:string,switchLabel:string}){
 const [bn,setBn]=useState(false); useEffect(()=>{ setBn(document.cookie.includes('ti_lang=bn')) },[]);
 const s=AUTH_STRINGS[bn?'bn':'en'];
 return <div className="site-page container-x py-8 md:py-14">
  <div className="mx-auto grid max-w-5xl overflow-hidden rounded-[18px] border border-[var(--glass-border)] bg-[var(--glass-surface)] shadow-[0_14px_40px_rgba(15,23,42,0.08)] backdrop-blur-xl lg:grid-cols-[1fr_1.05fr]">
   <aside className="auth-aside hidden lg:flex flex-col justify-between p-10 relative overflow-hidden">
    <div className="absolute -right-24 -top-24 w-72 h-72 rounded-full bg-secondary/20"/><div className="absolute -left-16 bottom-24 w-48 h-48 rounded-full bg-secondary/10"/>
    <div className="relative"><span className="bg-white rounded-2xl inline-flex p-2"><LogoMark height={52}/></span>
    <h2 className="text-3xl font-bold mt-8 leading-tight">{bn?'ত্রিপুরার প্রবেশদ্বার':<>Your Gateway<br/>to Tripura.</>}</h2>
    <ul className="mt-8 space-y-4 text-[15px] text-[var(--text-secondary)]">
     <li className="flex gap-3"><Check className="text-[var(--accent)] shrink-0 mt-0.5" size={19}/>{s.benefits[0]}</li>
     <li className="flex gap-3"><Bookmark className="text-[var(--accent)] shrink-0 mt-0.5" size={19}/>{s.benefits[1]}</li>
     <li className="flex gap-3"><Bell className="text-[var(--accent)] shrink-0 mt-0.5" size={19}/>{s.benefits[2]}</li>
     <li className="flex gap-3"><Globe2 className="text-[var(--accent)] shrink-0 mt-0.5" size={19}/>{bn?'English ও বাংলায় পুরো ওয়েবসাইট':'The whole website in English & Bengali'}</li>
    </ul></div>
    <p className="relative text-sm text-[var(--muted)]">{s.freeNote}</p>
   </aside>
   <section className="p-6 sm:p-10">
    <div className="lg:hidden flex justify-center mb-6"><LogoMark height={54}/></div>
    <p className="ui-eyebrow">Tripura Index</p><h1 className="ui-title mt-2">{title}</h1><p className="ui-subtitle mt-3">{subtitle}</p>
    <div className="mt-4 inline-flex items-center gap-2 bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-bold rounded-full px-3 py-1.5">{s.free} · {bn?'কোনো কার্ড লাগবে না':'No card required'}</div>
    {children}
    <p className="text-sm text-[var(--muted)] mt-6 text-center">{switchText} <Link href={switchHref} className="text-[var(--accent)] font-bold hover:underline">{switchLabel}</Link></p>
    <p className="text-center mt-3"><Link href="/" className="text-sm text-[var(--muted)] hover:text-[var(--accent)]">{s.continueFree} →</Link></p>
   </section>
  </div>
 </div>
}
