import Link from 'next/link';
import { cookies } from 'next/headers';
import ArrowLeft01Icon from '@hugeicons/core-free-icons/ArrowLeft01Icon';
import ArrowRight01Icon from '@hugeicons/core-free-icons/ArrowRight01Icon';
import ArrowUpRight01Icon from '@hugeicons/core-free-icons/ArrowUpRight01Icon';
import Award01Icon from '@hugeicons/core-free-icons/Award01Icon';
import Building02Icon from '@hugeicons/core-free-icons/Building02Icon';
import Calendar03Icon from '@hugeicons/core-free-icons/Calendar03Icon';
import ClipboardCheckIcon from '@hugeicons/core-free-icons/ClipboardCheckIcon';
import FireIcon from '@hugeicons/core-free-icons/FireIcon';
import FlashIcon from '@hugeicons/core-free-icons/FlashIcon';
import GraduationCapIcon from '@hugeicons/core-free-icons/GraduationCapIcon';
import IdentityCardIcon from '@hugeicons/core-free-icons/IdentityCardIcon';
import LandmarkIcon from '@hugeicons/core-free-icons/LandmarkIcon';
import Search01Icon from '@hugeicons/core-free-icons/Search01Icon';
import Shield01Icon from '@hugeicons/core-free-icons/Shield01Icon';
import UserMultipleIcon from '@hugeicons/core-free-icons/UserMultipleIcon';
import { api, fmtDate } from '@/lib/api';
import { Crumb, JsonLd } from './Cards';
import ContentRefresh from './ContentRefresh';
import Icon from './Icon';
import JobCategories from './JobCategories';
import JobTrending from './JobTrending';
import { JOB_FILTER_CATEGORIES, JOB_SECTIONS, getJobSection, jobSectionForCategory, type JobSectionId } from '@/lib/job-categories';
import { t, type Lang } from '@/lib/i18n';
import { breadcrumbs, collectionPage } from '@/lib/seo';
import styles from './jobs-listing.module.css';

type Params = Record<string, string | string[] | undefined>;
type Props = { searchParams?: Params; lockedCategory?: string; sectionId?: JobSectionId; basePath?: string };
const PAGE_SIZE = 20;
const officialBoards = {
  'tripura-government': [
    ['Tripura', 'https://tripura.gov.in/recruitments'],
    ['TPSC', 'https://tpsc.tripura.gov.in/'],
    ['Employment Services', 'https://employment.tripura.gov.in/'],
  ],
  'central-government': [
    ['UPSC', 'https://www.upsc.gov.in/advertisements/'],
    ['SSC', 'https://ssc.gov.in/'],
    ['Railways', 'https://rrb.indianrailways.gov.in/'],
    ['ISRO', 'https://www.isro.gov.in/CurrentOpportunities.html'],
    ['DRDO', 'https://www.drdo.gov.in/drdo/en/offerings/vacancies'],
  ],
};

const categoryIcons = {
  'tripura-government': <Icon icon={LandmarkIcon} size={19} />,
  'central-government': <Icon icon={Building02Icon} size={19} />,
  'police-defence': <Icon icon={Shield01Icon} size={19} />,
  teaching: <Icon icon={GraduationCapIcon} size={19} />,
  results: <Icon icon={ClipboardCheckIcon} size={19} />,
  'admit-cards': <Icon icon={IdentityCardIcon} size={19} />,
  education: <Icon icon={Award01Icon} size={19} />,
  private: <Icon icon={UserMultipleIcon} size={19} />,
};

function JobResultCard({ job, lang }: { job: any; lang: Lang }) {
  const bn = lang === 'bn';
  const ns = t(lang, 'notSpecified');
  const st = job.computed_status;
  const sector = job.categories?.includes('central-government') ? (bn ? 'কেন্দ্রীয় সরকার' : 'Central govt')
    : job.categories?.includes('tripura-government') ? (bn ? 'ত্রিপুরা সরকার' : 'Tripura govt')
      : job.job_type;
  const update = job.notice_type === 'result' || job.notice_type === 'admit-card';
  const badge = update ? (
    <span className={styles.badge}>{job.notice_type === 'result' ? (bn ? 'ফলাফল' : 'Result') : (bn ? 'প্রবেশপত্র' : 'Admit card')}</span>
  ) : st === 'closing-soon' ? (
    <span className={`${styles.badge} ${styles.badgeUrgent}`}>{t(lang, 'closingSoon')}</span>
  ) : st === 'closed' ? (
    <span className={`${styles.badge} ${styles.badgeClosed}`}>{t(lang, 'closed')}</span>
  ) : st === 'applications-open' && job.deadline ? (
    <span className={`${styles.badge} ${styles.badgeOpen}`}>{t(lang, 'applicationsOpen')}</span>
  ) : null;
  const d = job.deadline ? new Date(job.deadline) : null;
  return (
    <article className={styles.jobCard}>
      <time className={styles.jobDate} dateTime={job.deadline || undefined} aria-label={job.deadline ? fmtDate(job.deadline) : ns}>
        <span className={styles.jobDateDay}>{d ? d.toLocaleDateString(bn ? 'bn-IN' : 'en-IN', { day: '2-digit', timeZone: 'Asia/Kolkata' }) : '—'}</span>
        <span className={styles.jobDateMonth}>{d ? d.toLocaleDateString(bn ? 'bn-IN' : 'en-IN', { month: 'short', timeZone: 'Asia/Kolkata' }) : (bn ? 'তারিখ নেই' : 'No date')}</span>
      </time>
      <div className={styles.jobBody}>
        <div className={styles.jobTop}>
          {sector && <span className={styles.jobSector}>{sector}</span>}
          {badge}
        </div>
        <Link href={`/jobs/${job.slug}`}><h3 className={styles.jobTitle}>{bn && job.title_bn ? job.title_bn : job.title}</h3></Link>
        <p className={styles.jobMeta}>
          {job.organization && <span>{job.organization}</span>}
          <span>{job.qualification ? `${bn ? 'যোগ্যতা' : 'Qualification'}: ${job.qualification}` : ns}</span>
          <span>{bn ? 'শূন্যপদ' : 'Vacancies'}: {job.vacancies ?? '—'}</span>
        </p>
        {(job.apply_url || job.notification_url) && (
          <a href={job.apply_url || job.notification_url} target="_blank" rel="noopener" className={styles.jobApply}>
            {update ? (bn ? 'অফিসিয়াল আপডেট' : 'Official update') : t(lang, 'apply')}
            <Icon icon={ArrowUpRight01Icon} size={13} />
          </a>
        )}
      </div>
    </article>
  );
}

export default async function JobsListing({ searchParams = {}, lockedCategory, sectionId, basePath = '/jobs' }: Props) {
  const lang = (await cookies()).get('ti_lang')?.value === 'bn' ? 'bn' : 'en';
  const bn = lang === 'bn';
  const value = (key: string) => typeof searchParams[key] === 'string' ? searchParams[key] as string : '';
  const category = lockedCategory || value('category');
  const section = (sectionId ? getJobSection(sectionId) : undefined) || jobSectionForCategory(category);
  const activeSectionId = section?.id || 'all';
  const boards = category === 'tripura-government' || category === 'central-government' ? officialBoards[category] : null;
  const selected = JOB_FILTER_CATEGORIES.find(item => item.id === category);
  const update = category === 'results' || category === 'admit-cards';
  const type = value('type');
  const active = !update && value('active') === '1';
  const closing = !update && value('closing') === '1';
  const parsedPage = Number(value('page'));
  const page = Number.isSafeInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const params = new URLSearchParams();
  for (const key of ['q', 'district', 'type', 'qualification']) if (value(key)) params.set(key, value(key));
  if (!lockedCategory && value('category')) params.set('category', value('category'));
  if (active) params.set('active', '1');
  if (closing) params.set('closing', '1');
  const query = new URLSearchParams(params);
  if (lockedCategory && !query.has('category')) query.set('category', lockedCategory);
  query.set('skip', String((page - 1) * PAGE_SIZE));
  query.set('limit', String(PAGE_SIZE));
  const [data, districts, categories] = await Promise.all([
    api(`/api/jobs?${query}`), api('/api/districts'), api('/api/job-categories'),
  ]);
  const items = data?.items || [];
  const total = data?.total || 0;
  const pages = Math.ceil(total / PAGE_SIZE);
  const pageHeading = section && section.id !== 'all'
    ? (bn ? section.titleBn : section.title)
    : selected ? (bn ? selected.titleBn : selected.title) : (bn ? 'সব বিজ্ঞপ্তি' : 'All notifications');
  function href(changes: Record<string, string | undefined>) {
    const next = new URLSearchParams(params);
    for (const [key, val] of Object.entries(changes)) { if (val) next.set(key, val); else next.delete(key); }
    return `${basePath}${next.size ? `?${next}` : ''}#job-listings`;
  }
  const tabs = [
    { label: bn ? 'সব ধরন' : 'All types', value: '' },
    { label: bn ? 'সরকারি' : 'Government', value: 'government' },
    { label: bn ? 'বেসরকারি' : 'Private', value: 'private' },
    { label: bn ? 'অ্যাপ্রেন্টিসশিপ' : 'Apprenticeships', value: 'apprenticeship' },
  ];
  const activeSection = section && section.id !== 'all' ? section : undefined;
  const mastheadTitle = activeSection
    ? (bn ? activeSection.titleBn : activeSection.title)
    : (bn ? 'ত্রিপুরায় চাকরি' : 'Jobs in Tripura');
  const mastheadSubtitle = activeSection
    ? (bn ? activeSection.descriptionBn : activeSection.description)
    : (bn ? 'নিয়োগের ক্ষেত্র অনুযায়ী চাকরি, ফলাফল ও প্রবেশপত্র খুঁজুন। আবেদনের আগে মূল বিজ্ঞপ্তিতে যোগ্যতা, শেষ তারিখ ও ফি যাচাই করুন।' : 'Browse vacancies, results and admit cards by recruitment category. Check eligibility, the deadline and any fees in the original notice before applying.');
  return (
    <div lang={lang} className={styles.shell}>
      <div className={`container-x ${styles.page}`}>
        <ContentRefresh />
        <JsonLd data={breadcrumbs([
          { name: 'Home', path: '/' },
          { name: 'Jobs', path: '/jobs' },
          ...(activeSection ? [{ name: activeSection.title, path: activeSection.path }] : []),
        ])} />
        {data && items.length > 0 && (
          <JsonLd data={collectionPage({
            name: activeSection ? activeSection.title : selected ? (bn ? selected.titleBn : selected.title) : 'Tripura Jobs and Recruitment',
            description: activeSection ? activeSection.description : 'Published Tripura recruitment notices, results, admit cards and application deadlines with official source links.',
            path: `${basePath}${params.size ? `?${params}` : ''}`,
            language: bn ? 'bn-IN' : 'en-IN',
            items: items.map((job: any) => ({
              name: bn && job.title_bn ? job.title_bn : job.title,
              url: `/jobs/${job.slug}`,
              description: [job.organization, job.deadline ? `Deadline ${fmtDate(job.deadline)}` : ''].filter(Boolean).join(' · ') || undefined,
            })),
          })} />
        )}
        <Crumb items={[
          { label: bn ? 'হোম' : 'Home', href: '/' },
          { label: bn ? 'চাকরি' : 'Jobs', ...(activeSection ? { href: '/jobs' } : {}) },
          ...(activeSection ? [{ label: bn ? activeSection.shortBn : activeSection.short }] : []),
        ]} />
        <header className={styles.masthead}>
          <div className={styles.mastheadRow}>
            <div className={styles.mastheadCopy}>
              <span className={styles.kicker}>{activeSection ? (bn ? 'চাকরির বিভাগ' : 'Jobs section') : (bn ? 'কর্মসংস্থান' : 'Employment')}</span>
              <h1 className={styles.title}>{mastheadTitle}</h1>
              <p className={styles.subtitle}>{mastheadSubtitle}</p>
            </div>
            <Link href="/recruitment-calendar" className={styles.mastheadLink}>
              {bn ? 'নিয়োগ ক্যালেন্ডার' : 'Recruitment calendar'}<Icon icon={Calendar03Icon} size={14} />
            </Link>
          </div>
        </header>
        <nav aria-label={bn ? 'চাকরির বিভাগ' : 'Jobs sections'} className={styles.sections}>
          {JOB_SECTIONS.map(item => (
            <Link
              key={item.id}
              href={item.path}
              aria-current={activeSectionId === item.id ? 'page' : undefined}
              className={styles.sectionTab}
            >
              {bn ? item.shortBn : item.short}
            </Link>
          ))}
        </nav>
        <div className={styles.categoriesWrap}>
          <JobCategories
            counts={categories?.counts}
            totals={categories?.totals}
            lang={lang}
            selected={category}
            icons={categoryIcons}
            arrow={<Icon icon={ArrowRight01Icon} size={15} />}
          />
        </div>
        <section id="job-listings" aria-labelledby="job-listings-title" className={styles.listings}>
          <div className={styles.sectionHead}>
            <h2 id="job-listings-title" className={styles.sectionTitle}>
              {activeSection ? pageHeading : selected ? (bn ? selected.titleBn : selected.title) : (bn ? 'সব বিজ্ঞপ্তি' : 'All notifications')}
            </h2>
            <Link href={`${basePath}#job-listings`} className={styles.sectionLink}>{bn ? 'ফিল্টার মুছুন' : 'Clear filters'}</Link>
          </div>
          {boards && <nav aria-label={bn ? 'সরকারি নিয়োগ পোর্টাল' : 'Official recruitment portals'} className={styles.boards}>
            <span className={styles.boardsLabel}>{bn ? 'সরকারি পোর্টাল' : 'Official portals'}</span>
            {boards.map(([name, url]) => <a key={url} href={url} target="_blank" rel="noopener noreferrer" className={styles.boardLink}>
              {name}<Icon icon={ArrowUpRight01Icon} size={12} />
            </a>)}
          </nav>}
          <nav aria-label={bn ? 'চাকরির ধরন' : 'Job types'} className={styles.tabs}>
            {tabs.map(tab => <Link key={tab.value} href={href({ type: tab.value })} aria-current={type === tab.value ? 'page' : undefined} className={styles.tab}>{tab.label}</Link>)}
            {!update && <Link href={href({ closing: closing ? '' : '1' })} aria-current={closing ? 'page' : undefined} className={styles.tab}>{bn ? 'শীঘ্রই শেষ' : 'Closing soon'}</Link>}
          </nav>
          <form key={params.toString()} action={`${basePath}#job-listings`} className={styles.filters} role="search">
            {type && <input type="hidden" name="type" value={type} />}
            {closing && <input type="hidden" name="closing" value="1" />}
            {value('qualification') && <input type="hidden" name="qualification" value={value('qualification')} />}
            {!lockedCategory && value('category') && <input type="hidden" name="category" value={value('category')} />}
            <label className={`${styles.field} ${styles.fieldSearch}`}>
              <span className={styles.fieldLabel}>{bn ? 'খুঁজুন' : 'Search notifications'}</span>
              <span className={styles.searchBox}>
                <Icon icon={Search01Icon} size={16} />
                <input name="q" defaultValue={value('q')} placeholder={bn ? 'সংস্থা বা পদের নাম…' : 'Organisation or post…'} className={styles.searchInput} />
              </span>
            </label>
            {!lockedCategory && (
              <label className={`${styles.field} ${styles.fieldCategory}`}>
                <span className={styles.fieldLabel}>{bn ? 'বিভাগ' : 'Category'}</span>
                <select name="category" defaultValue={category} className={styles.select}>
                  <option value="">{bn ? 'সব বিভাগ' : 'All Categories'}</option>
                  {JOB_FILTER_CATEGORIES.map(item => <option key={item.id} value={item.id}>{bn ? item.titleBn : item.option}</option>)}
                </select>
              </label>
            )}
            <label className={`${styles.field} ${styles.fieldDistrict}`}>
              <span className={styles.fieldLabel}>{bn ? 'জেলা' : 'District'}</span>
              <select name="district" defaultValue={value('district')} className={styles.select}>
                <option value="">{bn ? 'সব জেলা' : 'All districts'}</option>
                {(districts || []).map((d: any) => <option key={d.id} value={d.slug}>{bn && d.name_bn ? d.name_bn : d.name}</option>)}
              </select>
            </label>
            <button className={styles.submitBtn}>{bn ? 'ছাঁকুন' : 'Filter'}</button>
            <label className={styles.checkRow}>
              <input type="checkbox" name="active" value="1" defaultChecked={active} />{bn ? 'শুধু সক্রিয় আবেদন' : 'Active applications only'}
            </label>
            <JobTrending
              lang={lang}
              className={styles.trendingRow}
              icons={{ flame: <Icon icon={FireIcon} size={15} />, zap: <Icon icon={FlashIcon} size={12} /> }}
            />
          </form>
          {data ? (
            <>
              <p className={styles.resultsMeta} role="status">
                {new Intl.NumberFormat(bn ? 'bn-IN' : 'en-IN').format(total)} {bn ? 'টি বিজ্ঞপ্তি পাওয়া গেছে' : 'notifications found'}
              </p>
              {items.length ? (
                <div className={styles.jobGrid}>
                  {items.map((job: any) => <JobResultCard key={job.id} job={job} lang={lang} />)}
                </div>
              ) : (
                <div className={styles.empty}>
                  <p>{t(lang, 'empty')}</p>
                  <Link href="/editorial-policy">
                    {bn ? 'আমরা কীভাবে উৎস যাচাই করি' : 'How we verify sources'}<Icon icon={ArrowRight01Icon} size={13} />
                  </Link>
                </div>
              )}
              {pages > 1 && <nav aria-label={bn ? 'বিজ্ঞপ্তির পৃষ্ঠা' : 'Notification pages'} className={styles.pagination}>
                {page > 1 ? <Link href={href({ page: String(page - 1) })} className={styles.pageLink}><Icon icon={ArrowLeft01Icon} size={14} />{bn ? 'আগের পৃষ্ঠা' : 'Previous'}</Link> : <span />}
                <span className={styles.pageInfo}>{bn ? `${page} / ${pages} পৃষ্ঠা` : `Page ${page} of ${pages}`}</span>
                {page < pages ? <Link href={href({ page: String(page + 1) })} className={styles.pageLink}>{bn ? 'পরের পৃষ্ঠা' : 'Next'}<Icon icon={ArrowRight01Icon} size={14} /></Link> : <span />}
              </nav>}
            </>
          ) : (
            <div className={styles.error} role="alert">
              <p>{bn ? 'বিজ্ঞপ্তি লোড করা যায়নি। আবার চেষ্টা করুন।' : 'Could not load notifications. Please try again.'}</p>
              <Link href={href({ page: String(page) })}>{bn ? 'আবার চেষ্টা করুন' : 'Retry'}<Icon icon={ArrowRight01Icon} size={13} /></Link>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
