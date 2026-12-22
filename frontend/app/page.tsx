import Link from 'next/link';
import { Suspense } from 'react';
import { cookies } from 'next/headers';
import { ArrowRight } from 'lucide-react';
import { api, siteUrl } from '@/lib/api';
import { pageMetadata } from '@/lib/seo';
import { t } from '@/lib/i18n';
import { JsonLd } from '@/components/Cards';
import NewsPhoto from '@/components/NewsPhoto';
import { getNewsPhoto } from '@/lib/news-photos';
import { topStories } from './_home/top-stories';
import MoreStories from './_home/MoreStories';
import EventSpotlight from './_home/EventSpotlight';
import LazySection from './_home/LazySection';
import JobTrending from '@/components/JobTrending';
import ContentRefresh from '@/components/ContentRefresh';
import { SectionSkeleton, TopStoriesSkeleton } from '@/components/Skeleton';
import SampleBanners from '@/components/SampleBanners';
import { Byline, titleFor, type Story } from './_home/shared';
import styles from './home.module.css';

export const dynamic = 'force-dynamic';
export const metadata = pageMetadata('/', 'Tripura News, Jobs & Tourism', 'Read Tripura headlines with source links. Find government and private job notices, recruitment deadlines, district guides and tourism events.');

async function LeadStory({news,lang}:{news:Promise<any>;lang:'en'|'bn'}) {
  const data=await news;const story:Story|undefined=data?.items?.[0];const bn=lang==='bn';
  if(!story) return <section className={`${styles.panel} ${styles.leadPanel}`} role={data?'region':'alert'}>
    <h1 className={styles.headline}>{bn?'ত্রিপুরার খবর ও চাকরি':'Tripura news and jobs'}</h1>
    <p className={styles.meta}>{data?(bn?'এই মুহূর্তে কোনো খবর নেই।':'No stories available right now.'):(bn?'খবর লোড করা যায়নি। আবার চেষ্টা করুন।':'Could not load news. Please try again.')}</p>
    <Link href="/news" className={styles.readStory}>{t(lang,'news')}<ArrowRight size={17}/></Link>
  </section>;
  const summary=bn&&story.summary_bn?story.summary_bn:story.summary;
  const hasPhoto = Boolean(getNewsPhoto(story));
  return <article className={`${styles.panel} ${styles.leadPanel} ${hasPhoto?'':styles.textLead}`}>
    <div className={styles.leadCopy}><span className={styles.leadKicker}>{bn?'প্রধান খবর':'The lead story'}</span>
      <Link href={`/news/${story.slug}`}><h1 className={styles.headline}>{titleFor(story,lang)}</h1></Link>
      {summary&&<p className={styles.leadSummary}>{summary}</p>}
      <div className="mt-4"><Byline story={story} lang={lang} lead/></div>
      <Link href={`/news/${story.slug}`} className={styles.readStory}>{bn?'খবরটি দেখুন':'Read full story'}<ArrowRight size={17}/></Link>
    </div>
    {hasPhoto && <NewsPhoto story={story} lang={lang} priority className={styles.leadPhoto}/>}
  </article>;
}

async function HomeNews({news,lang,more=false}:{news:Promise<{items:Story[]}|null>;lang:'en'|'bn';more?:boolean}){
  const data=await news;
  if (!data) return null;
  if (more) return <MoreStories items={data.items.slice(5)} lang={lang}/>;
  const items=data.items.slice(1,5);
  if(!items.length) return null;
  const bn=lang==='bn';
  return <section className={`${styles.panel} ${styles.newsPanel}`} aria-labelledby="latest-news-title">
    <div className={styles.sidebarHeading}>
      <h2 id="latest-news-title">{bn?'গুরুত্বপূর্ণ খবর':'Top stories'}</h2>
      <Link href="/news">{bn?'সব খবর':'All news'}<ArrowRight size={15} aria-hidden/></Link>
    </div>
    <ol className={styles.topStories}>
      {items.map((story,index)=><li key={story.id}>
        <span aria-hidden>{new Intl.NumberFormat(bn?'bn-IN':'en-IN',{minimumIntegerDigits:2}).format(index+1)}</span>
        <Link href={`/news/${story.slug}`}><h3>{titleFor(story,lang)}</h3><Byline story={story} lang={lang}/></Link>
      </li>)}
    </ol>
  </section>;
}

export default function Home(){
  const lang=cookies().get('ti_lang')?.value==='bn'?'bn':'en';const bn=lang==='bn';
  // One snapshot per refresh keeps the lead, sidebar and further reading distinct.
  const news=api('/api/news?limit=60').then(data=>Array.isArray(data?.items)?{items:topStories(data.items)}:null);
  return <div className={styles.canvas}><div className={`container-x ${styles.home}`}>
    <ContentRefresh/>
    <JsonLd data={{'@context':'https://schema.org','@graph':[
      {'@type':'Organization','@id':`${siteUrl}/#publisher`,name:'Tripura Index',url:siteUrl,logo:`${siteUrl}/icon.svg`},
      {'@type':'WebSite','@id':`${siteUrl}/#website`,name:'Tripura Index',url:siteUrl,inLanguage:['en','bn'],publisher:{'@id':`${siteUrl}/#publisher`}},
    ]}}/>
    <div className={styles.dashboard}>
      <Suspense fallback={<TopStoriesSkeleton/>}><LeadStory news={news} lang={lang}/></Suspense>
      <div className={styles.alertSlot}><LazySection section="job-alerts" lang={lang} label={bn?'চাকরির আপডেট':'Hot job alerts'}/></div>
      <div className={styles.jobColumn}>
        <LazySection section="jobs" lang={lang} label={t(lang,'jobs')}/>
        <div className={`${styles.panel} ${styles.shortcuts}`}>
          <JobTrending lang={lang} className={styles.shortcutRow}/>
          <LazySection section="district-links" lang={lang} label={bn?'জেলার লিংক':'District quick navigator'}/>
        </div>
      </div>
      <aside className={styles.sidebar}>
        <Suspense fallback={null}><EventSpotlight bn={bn}/></Suspense>
        <Suspense fallback={<SectionSkeleton section="latest-news"/>}><HomeNews news={news} lang={lang}/></Suspense>
      </aside>
    </div>
    <LazySection section="job-categories" lang={lang} label={bn?'নিয়োগ বিভাগ':'Recruitment categories'}/>
    <div className={styles.deadlineAdsGrid}>
      <div className={styles.panel}><LazySection section="deadlines" lang={lang} label={t(lang,'calendar')}/></div>
      <div className={`${styles.panel} ${styles.sampleAdsPanel}`}><SampleBanners lang={lang} compact/></div>
    </div>
    <div className={`${styles.panel} ${styles.educationPanel}`}><LazySection section="education" lang={lang} label={t(lang,'edu')}/></div>
    <section id="advertise" aria-label={t(lang,'advertise')} className="scroll-mt-36"><div id="local-offers" className="scroll-mt-36"><LazySection section="ads" lang={lang} label={t(lang,'ads')}/></div></section>
    <Suspense fallback={<SectionSkeleton section="stories"/>}><HomeNews news={news} lang={lang} more/></Suspense>
    <LazySection section="schemes" lang={lang} label={t(lang,'schemes')}/>
    <LazySection section="districts" lang={lang} label={t(lang,'explore')}/>
    <section className={styles.newsletter}><div><h2>{t(lang,'newsletter')}</h2><p>{bn?'চাকরির সময়সীমা ও আপনার জেলার খবর পান।':'Get job deadline reminders and news from your district.'}</p></div><Link href="/account">{bn?'ফ্রি অ্যাকাউন্ট খুলুন':'Create a free account'}<ArrowRight size={16}/></Link></section>
    <p className={styles.photoNote}>{bn?'খবরের ছবিগুলি প্রতীকী; সংশ্লিষ্ট ঘটনার ছবি নয়।':'News photos are illustrative and do not depict the reported event.'} <Link href="/photo-credits">{bn?'ছবির উৎস ও লাইসেন্স':'Photo credits & licenses'}</Link></p>
  </div></div>;
}
