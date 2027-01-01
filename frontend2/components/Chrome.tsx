'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import Briefcase01Icon from '@hugeicons/core-free-icons/Briefcase01Icon';
import Calendar03Icon from '@hugeicons/core-free-icons/Calendar03Icon';
import Cancel01Icon from '@hugeicons/core-free-icons/Cancel01Icon';
import Home01Icon from '@hugeicons/core-free-icons/Home01Icon';
import Location01Icon from '@hugeicons/core-free-icons/Location01Icon';
import Menu01Icon from '@hugeicons/core-free-icons/Menu01Icon';
import Moon02Icon from '@hugeicons/core-free-icons/Moon02Icon';
import NewspaperIcon from '@hugeicons/core-free-icons/NewspaperIcon';
import Search01Icon from '@hugeicons/core-free-icons/Search01Icon';
import Sun03Icon from '@hugeicons/core-free-icons/Sun03Icon';
import UserIcon from '@hugeicons/core-free-icons/UserIcon';
import { LogoMark, LogoLockup } from './Logo';
import AskPanel, { AskTrigger } from './AskPanel';
import Icon from './Icon';
import { t, type Lang } from '@/lib/i18n';

export default function Chrome({ lang, initialDark = false, children }: { lang: Lang; initialDark?: boolean; children: React.ReactNode }) {
  const [dark, setDark] = useState(initialDark);
  const [open, setOpen] = useState(false);
  const [askOpen, setAskOpen] = useState(false);
  const pathname = usePathname();
  const bn = lang === 'bn';

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    // Persist the choice so the server renders the same theme after refresh.
    const secure = location.protocol === 'https:' ? ';secure' : '';
    document.cookie = `ti_theme=${dark ? 'dark' : 'light'};path=/;max-age=31536000;samesite=lax${secure}`;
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
    { icon: Home01Icon, name: t(lang, 'home'), href: '/' },
    { icon: NewspaperIcon, name: t(lang, 'news'), href: '/news' },
    { icon: Briefcase01Icon, name: t(lang, 'jobs'), href: '/jobs' },
    { icon: Location01Icon, name: t(lang, 'districts'), href: '/districts' },
    { icon: Calendar03Icon, name: bn ? 'ক্যালেন্ডার' : 'Calendar', href: '/recruitment-calendar' },
  ];

  return (
    <div>
      <header className="site-header sticky top-0 z-50">
        <div className="site-header__top container-x flex h-16 items-center justify-between gap-2 md:h-[72px] md:gap-4 lg:gap-8">
          <Link href="/" className="site-brand flex shrink-0 items-center gap-1.5 md:gap-3" aria-label="Tripura Index home">
            <LogoMark height={44} className="site-brand__mark hidden h-7 w-auto min-[360px]:block sm:h-9 md:h-10" light={dark} />
            <span className="site-wordmark">Tripura <span>Index</span></span>
          </Link>
          <form action="/search" role="search" className="search-pill hidden min-w-0 max-w-[430px] flex-1 items-center gap-3 px-3.5 focus-within:border-[var(--accent)] md:flex">
            <button className="site-icon-btn py-2" aria-label={t(lang, 'search')}><Icon icon={Search01Icon} size={17} /></button>
            <input name="q" type="search" aria-label={t(lang, 'search')} placeholder={t(lang, 'searchPlaceholder')}
              className="site-search-input min-w-0 flex-1 bg-transparent py-2 text-sm placeholder:text-[var(--muted)] focus-visible:outline-none" />
          </form>
          <div className="site-actions flex items-center gap-0.5 sm:gap-1.5">
            <Link href="/search" aria-label={t(lang, 'search')} className="site-icon-btn p-2 md:hidden"><Icon icon={Search01Icon} size={18} /></Link>
            <button onClick={switchLanguage} aria-label="Switch language / ভাষা বদলান" className="site-lang">
              {bn ? 'EN' : 'বাংলা'}
            </button>
            <button onClick={() => setDark(!dark)} aria-label="Toggle theme" aria-pressed={dark} className="site-icon-btn p-2">
              {dark ? <Icon icon={Sun03Icon} size={18} /> : <Icon icon={Moon02Icon} size={18} />}
            </button>
            <Link href="/account" className="site-account hidden items-center gap-2 sm:flex">
              <Icon icon={UserIcon} size={17} />{t(lang, 'account')}
            </Link>
            <button className="site-icon-btn p-2 lg:hidden" onClick={() => setOpen(!open)} aria-label="Menu" aria-expanded={open} aria-controls="mobile-nav">
              {open ? <Icon icon={Cancel01Icon} size={20} /> : <Icon icon={Menu01Icon} size={20} />}
            </button>
          </div>
        </div>
        <div className="site-nav-row hidden lg:block">
          <nav aria-label="Primary" className="container-x flex items-center gap-6 whitespace-nowrap xl:gap-8">
            {links.map(([label, href]) => (
              <Link key={href} href={href} aria-current={isActive(href) ? 'page' : undefined}
                className="site-nav-link py-2.5">
                {label}
              </Link>
            ))}
          </nav>
        </div>
        {open && (
          <nav id="mobile-nav" aria-label="Mobile" className="site-mobile-nav container-x grid max-h-[70vh] grid-cols-2 gap-x-5 overflow-auto pb-3 lg:hidden">
            {[...links, [t(lang, 'exploreMap'), '/explore-tripura'], [t(lang, 'account'), '/account']].map(([label, href]) => (
              <Link key={href} href={href} onClick={() => setOpen(false)} className="site-mobile-link border-b py-3">{label}</Link>
            ))}
          </nav>
        )}
      </header>
      <main>{children}</main>
      <footer className={`site-footer ${['/', '/tourism', '/news', '/jobs', '/recruitment-calendar', '/districts', '/advertisements'].includes(pathname) ? '' : 'mt-12'}`.trim()}>
        <div className="container-x site-footer__grid grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-[1.35fr_1fr_1fr_1.35fr] lg:gap-10 lg:py-12">
          <div>
            <LogoLockup height={88} align="start" light={dark} />
            <p className="site-footer__tagline">{bn ? 'ত্রিপুরার প্রবেশদ্বার।' : 'Your Gateway to Tripura.'}</p>
          </div>
          <div>
            <b className="site-footer__heading">{bn ? 'অন্বেষণ করুন' : 'Explore'}</b>
            <ul className="site-footer__links">
              <li><Link href="/news">{t(lang, 'news')}</Link></li>
              <li><Link href="/jobs">{t(lang, 'jobs')}</Link></li>
              <li><Link href="/recruitment-calendar">{t(lang, 'calendar')}</Link></li>
              <li><Link href="/explore-tripura">{t(lang, 'exploreMap')}</Link></li>
            </ul>
          </div>
          <div>
            <b className="site-footer__heading">Tripura Index</b>
            <ul className="site-footer__links">
              <li><Link href="/about">{bn ? 'আমাদের সম্পর্কে' : 'About Tripura Index'}</Link></li>
              <li><Link href="/faq">{bn ? 'সাধারণ প্রশ্ন' : 'FAQ'}</Link></li>
              <li><Link href="/contact">{bn ? 'যোগাযোগ ও সংশোধন' : 'Contact & corrections'}</Link></li>
              <li><Link href="/editorial-policy">{bn ? 'সম্পাদকীয় নীতি' : 'Editorial & source policy'}</Link></li>
              <li><Link href="/photo-credits">{bn ? 'ছবির উৎস ও লাইসেন্স' : 'Photo credits & licenses'}</Link></li>
              <li><button type="button" onClick={() => setAskOpen(true)} className="site-footer__link-btn">{t(lang, 'ask')}</button></li>
              <li><Link href="/advertisements">{t(lang, 'advertise')}</Link></li>
              <li><Link href="/privacy">{bn ? 'গোপনীয়তা ও বিশ্লেষণ' : 'Privacy & analytics'}</Link></li>
            </ul>
          </div>
          <div>
            <b className="site-footer__heading">{t(lang, 'newsletter')}</b>
            <form action="/account" className="site-footer__form">
              <input required name="email" type="email" autoComplete="email" placeholder={bn ? 'ইমেল' : 'Email'} aria-label="Email" className="input site-footer__input" />
              <button className="site-footer__subscribe">{bn ? 'সাবস্ক্রাইব' : 'Subscribe'}</button>
            </form>
            <p className="site-footer__note">{bn ? 'পছন্দ অ্যাকাউন্টে পরিচালনা করুন।' : 'Manage preferences in your account.'}</p>
          </div>
        </div>
        <div className="site-footer__bottom">
          <div className="container-x">
            © {new Date().getFullYear()} Tripura Index · tripuraindex.in · © OpenStreetMap contributors · District boundaries: india-maps-data
          </div>
        </div>
      </footer>
      <nav aria-label="Mobile bottom" className="mobile-bottom-nav fixed inset-x-0 bottom-0 z-50 grid grid-cols-5 border-t lg:hidden">
        {quickLinks.map(({ icon, name, href }) => (
          <Link key={href} href={href} aria-current={isActive(href) ? 'page' : undefined}
            className="mobile-bottom-link">
            <Icon icon={icon} size={18} />{name}
          </Link>
        ))}
      </nav>
      <div className="h-14 lg:hidden" />
      {!askOpen && <AskTrigger label={t(lang, 'ask')} />}
      <AskPanel open={askOpen} onOpenChange={setAskOpen} lang={lang} dark={dark} />
    </div>
  );
}
