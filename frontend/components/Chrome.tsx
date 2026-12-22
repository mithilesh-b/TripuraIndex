'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  Search, Moon, Sun, Menu, X, User, Home, Newspaper, Briefcase,
  MapPin, CalendarDays,
} from 'lucide-react';
import { LogoMark, LogoLockup } from './Logo';
import AskPanel, { AskTrigger } from './AskPanel';
import { t, type Lang } from '@/lib/i18n';

export default function Chrome({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  const [dark, setDark] = useState(false);
  const [open, setOpen] = useState(false);
  const [askOpen, setAskOpen] = useState(false);
  const pathname = usePathname();
  const bn = lang === 'bn';

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

  useEffect(() => setOpen(false), [pathname]);

  function switchLanguage() {
    document.cookie = `ti_lang=${bn ? 'en' : 'bn'};path=/;max-age=31536000`;
    if (pathname === '/tourism') {
      const url = new URL(location.href);
      if (bn) url.searchParams.delete('lang');
      else url.searchParams.set('lang', 'bn');
      location.assign(url);
      return;
    }
    location.reload();
  }

  const links = [
    [t(lang, 'home'), '/'],
    [t(lang, 'news'), '/news'],
    [t(lang, 'jobs'), '/jobs'],
    [t(lang, 'calendar'), '/recruitment-calendar'],
    [t(lang, 'districts'), '/districts'],
    [bn ? 'পর্যটন' : 'Tourism', bn ? '/tourism?lang=bn' : '/tourism'],
    // [t(lang, 'education'), '/education'],
    // [bn ? 'প্রকল্প' : 'Schem es', '/schemes'],
    [t(lang, 'advertise'), '/advertisements'],
  ];

  function isActive(href: string) {
    const path = href.split('?')[0];
    return pathname === path || pathname.startsWith(path + '/');
  }

  const quickLinks = [
    { icon: Home, name: t(lang, 'home'), href: '/' },
    { icon: Newspaper, name: t(lang, 'news'), href: '/news' },
    { icon: Briefcase, name: t(lang, 'jobs'), href: '/jobs' },
    { icon: MapPin, name: t(lang, 'districts'), href: '/districts' },
    { icon: CalendarDays, name: bn ? 'ক্যালেন্ডার' : 'Calendar', href: '/recruitment-calendar' },
  ];

  return (
    <div>
      <header className="site-header sticky top-0 z-50">
        <div className="container-x flex h-16 items-center justify-between gap-2 md:h-20 md:gap-4 lg:gap-8">
          <Link href="/" className="flex shrink-0 items-center gap-1.5 md:gap-3" aria-label="Tripura Index home">
            <LogoMark height={44} className="hidden h-7 w-auto min-[360px]:block sm:h-9 md:h-11" light={dark} />
            <span className="text-[17px] font-bold leading-none tracking-tight sm:text-2xl md:text-[28px]">
              Tripura <span className="text-[var(--accent)]">Index</span>
            </span>
          </Link>
          <form action="/search" role="search" className="search-pill hidden min-w-0 max-w-[430px] flex-1 items-center gap-3 px-3.5 focus-within:border-[var(--accent)] md:flex">
            <button className="py-2.5 text-[var(--muted)]" aria-label={t(lang, 'search')}><Search size={18} /></button>
            <input name="q" type="search" aria-label={t(lang, 'search')} placeholder={t(lang, 'searchPlaceholder')}
              className="min-w-0 flex-1 bg-transparent py-2 text-sm placeholder:text-[var(--muted)] focus-visible:outline-none" />
          </form>
          <div className="flex items-center gap-0.5 sm:gap-2">
            <Link href="/search" aria-label={t(lang, 'search')} className="p-1.5 md:hidden"><Search size={19} /></Link>
            <button onClick={switchLanguage} aria-label="Switch language / ভাষা বদলান" className="rounded border border-slate-300 px-2 py-1 text-sm font-semibold dark:border-slate-600">
              {bn ? 'EN' : 'বাংলা'}
            </button>
            <button onClick={() => setDark(!dark)} aria-label="Toggle theme" aria-pressed={dark} className="p-1.5 sm:p-2">
              {dark ? <Sun size={19} /> : <Moon size={19} />}
            </button>
            <Link href="/account" className="hidden items-center gap-2 border-l border-line pl-4 text-sm font-medium sm:flex dark:border-slate-600">
              <User size={18} />{t(lang, 'account')}
            </Link>
            <button className="p-1.5 lg:hidden" onClick={() => setOpen(!open)} aria-label="Menu" aria-expanded={open} aria-controls="mobile-nav">
              {open ? <X size={21} /> : <Menu size={21} />}
            </button>
          </div>
        </div>
        <div className="hidden border-t border-line lg:block dark:border-slate-700">
          <nav aria-label="Primary" className="container-x flex items-center gap-5 whitespace-nowrap text-[13px] font-medium xl:gap-7 xl:text-sm">
            {links.map(([label, href]) => (
              <Link key={href} href={href} aria-current={isActive(href) ? 'page' : undefined}
                className="site-nav-link border-transparent pb-3 pt-3.5">
                {label}
              </Link>
            ))}
          </nav>
        </div>
        {open && (
          <nav id="mobile-nav" aria-label="Mobile" className="container-x grid max-h-[70vh] grid-cols-2 gap-x-3 overflow-auto pb-4 text-sm font-medium lg:hidden">
            {[...links, [t(lang, 'exploreMap'), '/explore-tripura'], [t(lang, 'account'), '/account']].map(([label, href]) => (
              <Link key={href} href={href} onClick={() => setOpen(false)} className="border-t border-line py-3 dark:border-slate-700">{label}</Link>
            ))}
          </nav>
        )}
      </header>
      <main>{children}</main>
      <footer className="site-footer mt-12">
        <div className="container-x grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <LogoLockup height={88} align="start" light={dark} />
            <p className="mt-3 text-sm text-[var(--text-secondary)]">{bn ? 'ত্রিপুরার প্রবেশদ্বার।' : 'Your Gateway to Tripura.'}</p>
          </div>
          <div>
            <b>{bn ? 'অন্বেষণ করুন' : 'Explore'}</b>
            <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
              <li><Link href="/news">{t(lang, 'news')}</Link></li>
              <li><Link href="/jobs">{t(lang, 'jobs')}</Link></li>
              <li><Link href="/recruitment-calendar">{t(lang, 'calendar')}</Link></li>
              <li><Link href="/explore-tripura">{t(lang, 'exploreMap')}</Link></li>
            </ul>
          </div>
          <div>
            <b>Tripura Index</b>
            <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
              <li><Link href="/editorial-policy">{bn ? 'সম্পাদকীয় নীতি' : 'Editorial & source policy'}</Link></li>
              <li><Link href="/photo-credits">{bn ? 'ছবির উৎস ও লাইসেন্স' : 'Photo credits & licenses'}</Link></li>
              <li><button type="button" onClick={() => setAskOpen(true)} className="hover:text-[var(--accent)]">{t(lang, 'ask')}</button></li>
              <li><Link href="/advertisements">{t(lang, 'advertise')}</Link></li>
            </ul>
          </div>
          <div>
            <b>{t(lang, 'newsletter')}</b>
            <form action="/account" className="mt-3 flex gap-2">
              <input required type="email" placeholder={bn ? 'ইমেল' : 'Email'} aria-label="Email" className="input min-w-0 text-sm" />
              <button className="btn rounded-full px-3 py-2 text-sm font-medium">{bn ? 'সাবস্ক্রাইব' : 'Subscribe'}</button>
            </form>
            <p className="mt-2 text-xs text-[var(--muted)]">{bn ? 'পছন্দ অ্যাকাউন্টে পরিচালনা করুন।' : 'Manage preferences in your account.'}</p>
          </div>
        </div>
        <div className="border-t border-[var(--rule)] px-5 py-4 text-center text-xs leading-relaxed text-[var(--muted)]">
          © {new Date().getFullYear()} Tripura Index · tripuraindex.in · © OpenStreetMap contributors · District boundaries: india-maps-data
        </div>
      </footer>
      <nav aria-label="Mobile bottom" className="mobile-bottom-nav fixed inset-x-0 bottom-0 z-50 grid grid-cols-5 border-t text-[10px] sm:text-xs lg:hidden">
        {quickLinks.map(({ icon: Icon, name, href }) => (
          <Link key={href} href={href} aria-current={isActive(href) ? 'page' : undefined}
            className="flex flex-col items-center gap-1 py-2 aria-[current=page]:font-semibold">
            <Icon size={18} />{name}
          </Link>
        ))}
      </nav>
      <div className="h-14 lg:hidden" />
      {!askOpen && <AskTrigger label={t(lang, 'ask')} />}
      <AskPanel open={askOpen} onOpenChange={setAskOpen} lang={lang} dark={dark} />
    </div>
  );
}
