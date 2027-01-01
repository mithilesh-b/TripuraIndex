'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import ArrowLeft01Icon from '@hugeicons/core-free-icons/ArrowLeft01Icon';
import ArrowRight01Icon from '@hugeicons/core-free-icons/ArrowRight01Icon';
import ArrowUpRight01Icon from '@hugeicons/core-free-icons/ArrowUpRight01Icon';
import BellIcon from '@hugeicons/core-free-icons/BellIcon';
import Bookmark01Icon from '@hugeicons/core-free-icons/Bookmark01Icon';
import Calendar03Icon from '@hugeicons/core-free-icons/Calendar03Icon';
import CalendarAdd01Icon from '@hugeicons/core-free-icons/CalendarAdd01Icon';
import Download01Icon from '@hugeicons/core-free-icons/Download01Icon';
import ListViewIcon from '@hugeicons/core-free-icons/ListViewIcon';
import Icon from '@/components/Icon';
import { useRemoteData } from '@/lib/useRemoteData';
import styles from './calendar.module.css';

const API = ((process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === 'development' ? 'http://localhost:8000' : '')).replace(/\/+$/, ''));

const KIND: Record<string, { label: string; color: string }> = {
  opening: { label: 'Applications open', color: '#0b6b58' },
  closing: { label: 'Last date', color: '#b7361f' },
  extended: { label: 'Deadline extended', color: '#7a5a2e' },
  exam: { label: 'Exam', color: '#121614' },
  result: { label: 'Result', color: '#7d3550' },
  admitcard: { label: 'Admit card', color: '#365f79' },
};

function CalendarSkeleton({ bn }: { bn: boolean }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">{bn ? 'নিয়োগ ক্যালেন্ডার লোড হচ্ছে…' : 'Loading recruitment calendar…'}</span>
      <div aria-hidden="true" className={styles.calendarPanel}>
        <div className={styles.skWeekdays}>
          {Array.from({ length: 7 }, (_, index) => (
            <span key={index}><i className={styles.skBlock} style={{ width: 28, height: 9, margin: '0 auto' }} /></span>
          ))}
        </div>
        <div className={styles.skCalendarGrid}>
          {Array.from({ length: 35 }, (_, index) => (
            <div key={index} className={styles.skDay}>
              <i className={styles.skBlock} style={{ width: 16, height: 10 }} />
              {index % 5 === 1 && <i className={styles.skBlock} style={{ width: '100%', height: 16 }} />}
              {index % 9 === 4 && <i className={styles.skBlock} style={{ width: '80%', height: 16 }} />}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function EventsSkeleton({ bn }: { bn: boolean }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">{bn ? 'নিয়োগের ইভেন্ট লোড হচ্ছে…' : 'Loading recruitment events…'}</span>
      <div aria-hidden="true" className={styles.eventGrid}>
        {[0, 1, 2, 3].map(index => (
          <div key={index} className={styles.eventCard}>
            <div className={styles.eventTop}>
              <i className={styles.skBlock} style={{ width: 108, height: 18 }} />
              <i className={styles.skBlock} style={{ width: 92, height: 10 }} />
            </div>
            <i className={styles.skBlock} style={{ width: index % 2 ? '72%' : '86%', height: 18, marginTop: 12 }} />
            <i className={styles.skBlock} style={{ width: '62%', height: 18, marginTop: 6 }} />
            <i className={styles.skBlock} style={{ width: '78%', height: 11, marginTop: 12 }} />
            <i className={styles.skBlock} style={{ width: '54%', height: 11, marginTop: 7 }} />
            <i className={styles.skBlock} style={{ width: 168, height: 30, marginTop: 16 }} />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Page() {
  const [view, setView] = useState<'month' | 'list'>('month');
  const now = new Date();
  const [cursor, setCursor] = useState(new Date(now.getFullYear(), now.getMonth(), 1));
  const [type, setType] = useState('');
  const [org, setOrg] = useState('');
  const [district, setDistrict] = useState('');
  const [qual, setQual] = useState('');
  const [lang, setLang] = useState('en');
  const bn = lang === 'bn';
  useEffect(() => { if (document.cookie.includes('ti_lang=bn')) setLang('bn'); }, []);
  const monthStr = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`;
  const districtsResource = useRemoteData<any[]>(API + '/api/districts');
  const districts = Array.isArray(districtsResource.data) ? districtsResource.data : [];
  const qs = new URLSearchParams();
  if (view === 'month') qs.set('month', monthStr);
  if (type) qs.set('type', type);
  if (org) qs.set('org', org);
  if (district) qs.set('district', district);
  if (qual) qs.set('qualification', qual);
  const feed = useRemoteData<{ events: any[] }>(`${API}/api/recruitment-calendar?${qs}`);
  const events = feed.data?.events || [];
  const byDay = useMemo(() => {
    const m: Record<string, any[]> = {};
    events.forEach(e => { (m[e.date] = m[e.date] || []).push(e); });
    return m;
  }, [events]);
  const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const startDay = (first.getDay() + 6) % 7;
  const days = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();

  function ics() {
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Tripura Index//Recruitment//EN'];
    events.forEach(e => {
      const d = e.date.replaceAll('-', '');
      lines.push('BEGIN:VEVENT', `UID:${e.id}@tripuraindex.in`, `DTSTART;VALUE=DATE:${d}`, `SUMMARY:${(KIND[e.kind]?.label || e.kind) + ': ' + e.title}`, `URL:https://tripuraindex.in/jobs/${e.slug}`, 'END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/calendar' }));
    a.download = 'tripura-recruitment.ics';
    a.click();
  }

  function gcal(e: any) {
    const d = e.date.replaceAll('-', '');
    const txt = encodeURIComponent(`${KIND[e.kind]?.label || e.kind}: ${e.title}`);
    window.open(`https://calendar.google.com/calendar/render?action=TEMPLATE&text=${txt}&dates=${d}/${d}&details=${encodeURIComponent('Tripura Index — official notification: ' + (e.notification_url || e.apply_url || ''))}`, '_blank');
  }

  function countdown(ds: string) {
    const diff = Math.ceil((new Date(ds + 'T23:59:59').getTime() - Date.now()) / 86400000);
    return diff < 0 ? `${-diff}d ${bn ? 'ago' : 'ago'}` : diff === 0 ? (bn ? 'আজ শেষ' : 'Ends today') : `${diff}d ${bn ? 'বাকি' : 'left'}`;
  }

  const weekdayLabels = bn ? ['সোম', 'মঙ্গল', 'বুধ', 'বৃহ', 'শুক্র', 'শনি', 'রবি'] : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  return (
    <div lang={lang} className={styles.shell}>
      <div className={`container-x ${styles.page}`}>
        <span className={styles.kicker}>{bn ? 'নিয়োগ' : 'Recruitment'}</span>
        <h1 className={styles.title}><Icon icon={Calendar03Icon} size={28} />{bn ? 'নিয়োগ ক্যালেন্ডার' : 'Recruitment Calendar'}</h1>
        <p className={styles.subtitle}>
          {bn ? 'সরকারি বিজ্ঞপ্তি থেকে স্বয়ংক্রিয়ভাবে তৈরি — আবেদন শুরু/শেষ, বর্ধিত ডেডলাইন। মেয়াদোত্তীর্ণ পদের ডেডলাইন ক্লোজড হিসেবে দেখানো হয়।' : 'Built automatically from official notifications — opening/closing dates and extensions. Expired vacancies show as closed.'}
        </p>

        <section className={styles.controls} aria-label={bn ? 'ক্যালেন্ডার নিয়ন্ত্রণ' : 'Calendar controls'}>
          <div className={styles.controlsTop}>
            <div className={styles.viewToggle} role="group" aria-label={bn ? 'দৃশ্য' : 'View'}>
              <button type="button" onClick={() => setView('month')} aria-pressed={view === 'month'} className={styles.viewBtn}>{bn ? 'মাস' : 'Month'}</button>
              <button type="button" onClick={() => setView('list')} aria-pressed={view === 'list'} className={styles.viewBtn}><Icon icon={ListViewIcon} size={14} />{bn ? 'তালিকা' : 'List'}</button>
            </div>
            <div className={styles.controlsActions}>
              <button type="button" onClick={ics} disabled={feed.loading || !!feed.error || !events.length} className={styles.exportBtn}>
                <Icon icon={Download01Icon} size={15} />{bn ? 'ICS ডাউনলোড' : 'Export .ics'}
              </button>
              <Link href="/account" className={styles.remindersLink}><Icon icon={BellIcon} size={15} />{bn ? 'রিমাইন্ডার সেট করুন' : 'Set reminders'}</Link>
            </div>
          </div>
          <div className={styles.filterRow}>
            <select value={type} onChange={e => setType(e.target.value)} className={styles.control} aria-label="Job type">
              <option value="">{bn ? 'সব ধরন' : 'All types'}</option>
              <option value="government">{bn ? 'সরকারি' : 'Government'}</option>
              <option value="private">{bn ? 'বেসরকারি' : 'Private'}</option>
              <option value="apprenticeship">{bn ? 'অ্যাপ্রেন্টিসশিপ' : 'Apprenticeships'}</option>
            </select>
            <input value={org} onChange={e => setOrg(e.target.value)} placeholder="TPSC / TRBT / Police…" className={styles.control} aria-label="Organisation" />
            <select value={district} onChange={e => setDistrict(e.target.value)} className={styles.control} aria-label="District">
              <option value="">{bn ? 'সব জেলা' : 'All districts'}</option>
              {districts.map((d: any) => <option key={d.id} value={d.slug}>{d.name}</option>)}
            </select>
            <input value={qual} onChange={e => setQual(e.target.value)} placeholder={bn ? 'যোগ্যতা (যেমন Graduate)' : 'Qualification e.g. Graduate'} className={styles.control} aria-label="Qualification" />
          </div>
          <div className={styles.legend}>
            {Object.entries(KIND).map(([key, value]) => (
              <span key={key} className={styles.legendItem}>
                <i className={styles.legendSwatch} style={{ background: value.color }} aria-hidden="true" />{value.label}
              </span>
            ))}
          </div>
        </section>

        {view === 'month' && (
          <section className={styles.monthSection} aria-label={bn ? 'মাসের ক্যালেন্ডার' : 'Month calendar'}>
            <div className={styles.monthBar}>
              <button type="button" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))} className={styles.monthBtn} aria-label="Previous month"><Icon icon={ArrowLeft01Icon} size={16} /></button>
              <h2 className={styles.monthTitle}>{cursor.toLocaleDateString(bn ? 'bn-IN' : 'en-IN', { month: 'long', year: 'numeric' })}</h2>
              <button type="button" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))} className={styles.monthBtn} aria-label="Next month"><Icon icon={ArrowRight01Icon} size={16} /></button>
            </div>
            {feed.loading ? <CalendarSkeleton bn={bn} /> : !feed.error && (
              <div className={styles.calendarPanel}>
                <div className={styles.weekdays}>
                  {weekdayLabels.map(day => <div key={day}>{day}</div>)}
                </div>
                <div className={styles.calendarGrid}>
                  {Array.from({ length: startDay }).map((_, index) => <div key={`e${index}`} className={`${styles.dayCell} ${styles.dayEmpty}`} aria-hidden="true" />)}
                  {Array.from({ length: days }).map((_, index) => {
                    const ds = `${monthStr}-${String(index + 1).padStart(2, '0')}`;
                    const evs = byDay[ds] || [];
                    return (
                      <div key={ds} className={styles.dayCell}>
                        <span className={styles.dayNumber}>{index + 1}</span>
                        {evs.slice(0, 2).map((e: any) => (
                          <button
                            key={e.id}
                            type="button"
                            onClick={() => gcal(e)}
                            title={`${e.title} — click for Google Calendar`}
                            className={styles.dayEvent}
                            style={{ borderLeftColor: KIND[e.kind]?.color || 'var(--cal-ink)' }}
                          >
                            {e.organization || e.title}
                          </button>
                        ))}
                        {evs.length > 2 && <span className={styles.dayMore}>+{evs.length - 2}</span>}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        )}

        <section className={styles.eventsSection} aria-labelledby="calendar-events-title">
          <div className={styles.sectionHead}>
            <h2 id="calendar-events-title" className={styles.sectionTitle}>
              {view === 'month' ? (bn ? 'এই মাসের ইভেন্ট' : 'Events this month') : (bn ? 'আসন্ন ডেডলাইন' : 'Upcoming deadlines')}
              {!feed.loading && !feed.error && ` (${events.length})`}
            </h2>
          </div>
          {feed.error ? (
            <div className={styles.error} role="alert">
              <p>{bn ? 'নিয়োগ ক্যালেন্ডার লোড করা যায়নি। আবার চেষ্টা করুন।' : 'Could not load recruitment events. Please try again.'}</p>
              <button type="button" onClick={feed.reload} className={styles.retryBtn}>{bn ? 'আবার চেষ্টা করুন' : 'Retry'}</button>
            </div>
          ) : feed.loading ? (
            <EventsSkeleton bn={bn} />
          ) : events.length ? (
            <div className={styles.eventGrid}>
              {events.map((e: any) => (
                <article key={e.id} className={styles.eventCard}>
                  <div className={styles.eventTop}>
                    <span className={styles.kindBadge} style={{ background: KIND[e.kind]?.color || 'var(--cal-ink)' }}>
                      {KIND[e.kind]?.label || e.kind}{e.previous_date ? ` · was ${e.previous_date}` : ''}
                    </span>
                    <span className={styles.eventWhen}>{e.date} · {countdown(e.date)}</span>
                  </div>
                  <Link href={`/jobs/${e.slug}`}><h3 className={styles.eventTitle}>{e.title}</h3></Link>
                  <p className={styles.eventMeta}>
                    {e.organization && <span>{e.organization}</span>}
                    <span>{bn ? 'যোগ্যতা' : 'Qualification'}: {e.qualification || (bn ? 'অফিসিয়াল বিজ্ঞপ্তিতে উল্লেখ নেই।' : 'Not specified in official notification.')}</span>
                    <span>{bn ? 'শূন্যপদ' : 'Vacancies'}: {e.vacancies ?? '—'}</span>
                  </p>
                  <p className={styles.eventStatus}>
                    Status: <b>{(e.status || '').replaceAll('-', ' ')}</b>
                    {e.verified_at ? ` · ${bn ? 'যাচাই' : 'Verified'}: ${new Date(e.verified_at).toLocaleDateString(bn ? 'bn-IN' : 'en-IN')}` : ''}
                  </p>
                  <div className={styles.eventActions}>
                    {e.notification_url && (
                      <a href={e.notification_url} target="_blank" rel="noopener" className={`${styles.actionBtn} ${styles.actionPrimary}`}>
                        PDF<Icon icon={ArrowUpRight01Icon} size={12} />
                      </a>
                    )}
                    {e.apply_url && (
                      <a href={e.apply_url} target="_blank" rel="noopener" className={styles.actionBtn}>
                        {bn ? 'আবেদন' : 'Apply'}<Icon icon={ArrowUpRight01Icon} size={12} />
                      </a>
                    )}
                    <button type="button" onClick={() => gcal(e)} className={styles.actionBtn}>
                      <Icon icon={CalendarAdd01Icon} size={13} />Google Calendar
                    </button>
                    <Link href="/account" className={styles.actionBtn}>
                      <Icon icon={Bookmark01Icon} size={13} />{bn ? 'সংরক্ষণ' : 'Save'}
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className={styles.empty}>{bn ? 'এই সময়ে কোনো নিয়োগ ইভেন্ট নেই।' : 'No recruitment events in this view yet.'}</p>
          )}
        </section>
      </div>
    </div>
  );
}
