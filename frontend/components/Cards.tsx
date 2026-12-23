import ContentImage from './ContentImage';
import NewsPhoto from './NewsPhoto';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, ChevronRight } from 'lucide-react';
import { fmtDate } from '@/lib/api';
import { t, type Lang } from '@/lib/i18n';
import styles from './page-ui.module.css';

export function Empty({ lang = 'en' }: { lang?: Lang }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[2px] border border-[var(--rule)] border-t-[3px] border-t-[var(--text-primary)] bg-[var(--surface)] px-6 py-12 text-center">
      <p className="text-sm text-[var(--muted)]">{t(lang, 'empty')}</p>
      <Link href="/editorial-policy" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent)] hover:underline">
        {lang === 'bn' ? 'আমরা কীভাবে উৎস যাচাই করি' : 'How we verify sources'}<ArrowRight size={14} aria-hidden />
      </Link>
    </div>
  );
}

export function BnPending({ item, lang }: any) {
  if (lang !== 'bn') return null;
  const done = item?.translation_status === 'done' || item?.summary_bn || item?.title_bn;
  if (done) return null;
  return <p className="mt-4 rounded-[2px] border border-[#E4D3A3] border-l-[3px] border-l-[#B77B12] bg-[#FBF6E7] p-3 text-sm text-[#5C4A1E] dark:border-[#4A3D20] dark:border-l-[#E0A33A] dark:bg-[#221D10] dark:text-[#E8D9B5]" lang="bn">{t('bn', 'bnPending')}</p>;
}

/** Homepage-style page header: breadcrumb, eyebrow, display title, muted subtitle, optional actions. */
export function PageHeader({ eyebrow, title, subtitle, crumb, actions }: { eyebrow?: string; title: string; subtitle?: string; crumb?: any[]; actions?: any }) {
  return (
    <header className="mb-8 md:mb-10">
      {crumb && <Crumb items={crumb} />}
      {eyebrow && <p className={styles.eyebrow}>{eyebrow}</p>}
      <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className={styles.title}>{title}</h1>
          {subtitle && <p className={`${styles.subtitle} mt-3 max-w-2xl`}>{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </header>
  );
}

/** Homepage section heading: title left, accent action right, 2px rule beneath. */
export function SectionTitle({ title, href, link }: { title: string; href?: string; link?: string }) {
  return (
    <div className={styles.sectionTitle}>
      <h2>{title}</h2>
      {href && link && <Link href={href}>{link}<ArrowRight size={15} aria-hidden /></Link>}
    </div>
  );
}

export function NewsCard({ n, lang = 'en' }: any) {
  const title = lang === 'bn' && n.title_bn ? n.title_bn : n.title;
  const sum = lang === 'bn' && n.summary_bn ? n.summary_bn : n.summary;
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-[2px] border border-[var(--rule)] bg-[var(--surface)]">
      <NewsPhoto story={n} lang={lang} />
      <Link href={`/news/${n.slug}`} className="flex h-full flex-col">
        <div className="flex flex-1 flex-col p-4 md:p-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--accent)]">
            {(n.category || 'local-events').replaceAll('-', ' ')}{n.district_slug ? ` · ${n.district_slug.replaceAll('-', ' ')}` : ''}
          </p>
          <h3 className="mt-2 text-[17px] font-semibold leading-snug tracking-[-0.01em] decoration-[var(--accent)] group-hover:underline group-hover:underline-offset-4">{title}</h3>
          {sum && <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[var(--muted)]">{sum}</p>}
          <p className={`${styles.meta} mt-auto pt-3`}>
            {n.publisher && <span>{n.publisher}</span>}
            {n.published_at && <time dateTime={n.published_at}>{fmtDate(n.published_at)}</time>}
          </p>
        </div>
      </Link>
    </article>
  );
}

export function JobCard({ j, lang = 'en' }: any) {
  const ns = t(lang, 'notSpecified');
  const st = j.computed_status;
  const sector = j.categories?.includes('central-government') ? (lang === 'bn' ? 'কেন্দ্রীয় সরকার' : 'Central govt')
    : j.categories?.includes('tripura-government') ? (lang === 'bn' ? 'ত্রিপুরা সরকার' : 'Tripura govt') : j.job_type;
  const update = j.notice_type === 'result' || j.notice_type === 'admit-card';
  const badge = update ? <span className="rounded-full border border-[var(--glass-border)] bg-[var(--pill-surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-primary)]">{j.notice_type === 'result' ? lang === 'bn' ? 'ফলাফল' : 'Result' : lang === 'bn' ? 'প্রবেশপত্র' : 'Admit card'}</span> : st === 'closing-soon'
    ? <span className="rounded-full bg-[var(--urgent-surface)] px-2 py-0.5 text-[11px] font-bold text-[var(--urgent-text)]">{t(lang, 'closingSoon')}</span>
    : st === 'closed'
      ? <span className="rounded-full border border-[var(--glass-border)] bg-[var(--pill-surface)] px-2 py-0.5 text-[11px] font-bold text-[var(--muted)]">{t(lang, 'closed')}</span>
      : st === 'applications-open' && j.deadline
        ? <span className="rounded-full border border-[var(--glass-border)] bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--accent)]">{t(lang, 'applicationsOpen')}</span>
        : null;
  const d = j.deadline ? new Date(j.deadline) : null;
  return (
    <article className="ui-panel ui-panel-hover group p-4 md:p-5">
      <div className="flex items-start gap-4">
        <time dateTime={j.deadline || undefined} className="w-14 shrink-0 border-r border-[var(--rule)] pr-3 text-center text-[var(--accent)]" aria-label={j.deadline ? fmtDate(j.deadline) : ns}>
          <span className="block text-xl font-semibold leading-none">{d ? d.toLocaleDateString(lang === 'bn' ? 'bn-IN' : 'en-IN', { day: '2-digit', timeZone: 'Asia/Kolkata' }) : '—'}</span>
          <span className="mt-1 block text-[11px] font-medium uppercase">{d ? d.toLocaleDateString(lang === 'bn' ? 'bn-IN' : 'en-IN', { month: 'short', timeZone: 'Asia/Kolkata' }) : (lang === 'bn' ? 'তারিখ নেই' : 'No date')}</span>
        </time>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--accent)]">{sector}</span>{badge}
          </div>
          <Link href={`/jobs/${j.slug}`}><h3 className="mt-1.5 text-[15px] font-medium leading-relaxed decoration-[var(--accent)] group-hover:underline group-hover:underline-offset-4">{lang === 'bn' && j.title_bn ? j.title_bn : j.title}</h3></Link>
          <p className={`${styles.meta} mt-1`}>
            {j.organization && <span>{j.organization}</span>}
            <span>{j.qualification ? `${lang === 'bn' ? 'যোগ্যতা' : 'Qualification'}: ${j.qualification}` : ns}</span>
            <span>{lang === 'bn' ? 'শূন্যপদ' : 'Vacancies'}: {j.vacancies ?? '—'}</span>
          </p>
          {(j.apply_url || j.notification_url) && (
            <a href={j.apply_url || j.notification_url} target="_blank" rel="noopener" className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-[var(--accent)] hover:underline">
              {update ? lang === 'bn' ? 'অফিসিয়াল আপডেট' : 'Official update' : t(lang, 'apply')}<ArrowUpRight size={14} aria-hidden />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}

export function AdCard({ a, lang = 'en' }: any) {
  return (
    <article className="ui-panel ui-panel-hover overflow-hidden">
      <Link href={`/advertisements/${a.slug}`} className="block">
        <ContentImage src={a.image_url} className="aspect-video w-full object-contain" />
        <div className="p-4">
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">{t(lang, 'sponsored')}</span>
          <h3 className="mt-1 font-semibold leading-snug">{lang === 'bn' && a.title_bn ? a.title_bn : a.title}</h3>
          <p className="mt-1 line-clamp-2 text-sm text-[var(--muted)]">{a.description}</p>
          <p className={styles.meta}><span>{a.category}</span><span>{lang === 'bn' ? 'মেয়াদ' : 'Valid to'} {fmtDate(a.valid_to) || '—'}</span></p>
        </div>
      </Link>
    </article>
  );
}

export function JsonLd({ data }: { data: object }) {
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}

export function Crumb({ items }: any) {
  return (
    <nav aria-label="Breadcrumb" className="mb-5 text-[13px] text-[var(--muted)]">
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map((x: any, i: number) => (
          <li key={i} className="inline-flex items-center gap-1.5">
            {i > 0 && <ChevronRight size={13} aria-hidden />}
            {x.href ? <Link href={x.href} className="hover:text-[var(--accent)]">{x.label}</Link> : <span className="font-medium text-inherit" aria-current="page">{x.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}
