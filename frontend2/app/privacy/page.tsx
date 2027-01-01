import { Crumb } from '@/components/Cards';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata(
  '/privacy',
  'Privacy & Analytics Policy',
  'How Tripura Index measures readership with privacy-conscious, first-party analytics.',
);

export default async function PrivacyPage() {
  const bn = (await cookies()).get('ti_lang')?.value === 'bn';
  const S = ({ h, children }: any) => (
    <section className="mt-10">
      <div className="ui-section-title"><h2>{h}</h2></div>
      <div className="mt-4 max-w-3xl space-y-3 text-[15px] leading-relaxed text-[var(--muted)] [&_p]:whitespace-pre-line">{children}</div>
    </section>
  );
  return (
    <div className="site-page container-x max-w-4xl py-8 md:py-10">
      <Crumb items={[{ label: bn ? 'হোম' : 'Home', href: '/' }, { label: bn ? 'গোপনীয়তা' : 'Privacy' }]} />
      <p className="ui-eyebrow">{bn ? 'স্বচ্ছতা ও আস্থা' : 'Trust & transparency'}</p>
      <h1 className="ui-title mt-2">{bn ? 'গোপনীয়তা ও বিশ্লেষণ নীতি' : 'Privacy & Analytics Policy'}</h1>
      <p className="ui-subtitle mt-3 max-w-3xl">
        {bn
          ? 'ট্রিপুরা ইনডেক্স (tripuraindex.in) পাঠক সংখ্যা ও জনপ্রিয় বিষয় বুঝতে নিজস্ব, গোপনীয়তা-সচেতন বিশ্লেষণ ব্যবহার করে। আমরা বিজ্ঞাপন নেটওয়ার্ক, তৃতীয় পক্ষের ট্র্যাকিং পিক্সেল বা ফিঙ্গারপ্রিন্টিং ব্যবহার করি না।'
          : 'Tripura Index (tripuraindex.in) uses privacy-conscious, first-party analytics to understand readership and popular topics. We do not use advertising networks, third-party tracking pixels or browser fingerprinting.'}
      </p>

      <S h={bn ? 'আমরা কী পরিমাপ করি' : 'What we measure'}>
        <p>
          {bn
            ? 'পাবলিক পাতাগুলোর পেজভিউ, অনন্য দর্শক, সেশন, উৎস রেফারার হোস্ট (যেমন সার্চ ইঞ্জিন বা সোশ্যাল নেটওয়ার্কের ডোমেইন), UTM ক্যাম্পেইন ট্যাগ, মোটামুটি দেশ/অঞ্চল/শহর, ডিভাইসের ধরন, ব্রাউজার, অপারেটিং সিস্টেম এবং ভাষা। পরিমাপ শুধু পাবলিক পাতায় সীমাবদ্ধ; অ্যাডমিন, লগইন ও API পথ ট্র্যাক করা হয় না।'
            : 'Pageviews, unique visitors, sessions, external referrer hosts (for example a search engine or social network domain), UTM campaign tags, coarse country/region/city, device type, browser, operating system and language for public pages only. Admin, sign-in and API paths are not tracked.'}
        </p>
      </S>

      <S h={bn ? 'কী সংরক্ষণ করা হয় না' : 'What we do not store'}>
        <p>
          {bn
            ? 'আমরা কাঁচা IP ঠিকানা, সম্পূর্ণ User-Agent স্ট্রিং, নাম, ইমেইল বা কোনো বিজ্ঞাপন শনাক্তকারী সংরক্ষণ করি না। ব্রাউজারে থাকা একটি র‍্যান্ডম দর্শক আইডি সার্ভারে HMAC দিয়ে হ্যাশ করে সংরক্ষণ করা হয়; এটি লগইন টোকেন নয় এবং কোনো অ্যাকাউন্টের সঙ্গে যুক্ত নয়। রেফারারের শুধু হোস্টনাম রাখা হয়, সম্পূর্ণ URL বা কোয়েরি প্যারামিটার নয়।'
            : 'We do not store raw IP addresses, full user-agent strings, names, email addresses or advertising identifiers. A random visitor identifier in your browser is HMAC-hashed on the server; it is not a login token and is never linked to an account. For referrers, only the hostname is kept — never the full URL or query string.'}
        </p>
      </S>

      <S h={bn ? 'ভৌগোলিক তথ্য' : 'Geographic data'}>
        <p>
          {bn
            ? 'দেশ, অঞ্চল ও শহর শুধু হোস্টিং/CDN প্রদত্ত ভৌগোলিক হেডার থেকে নেওয়া হয়, অথবা সার্ভারে স্ব-হোস্ট করা ঐচ্ছিক GeoIP ডেটাবেস থেকে। কোনো বাহ্যিক জিওলোকেশন API-তে দর্শকের IP পাঠানো হয় না। তথ্য না থাকলে "Unknown" দেখানো হয় — কোনো অবস্থান অনুমান করা হয় না।'
            : 'Country, region and city come only from geo headers supplied by the hosting/CDN provider or from an optional self-hosted GeoIP database on the server. Visitor IPs are not sent to an external geolocation API. When no value is supplied we show "Unknown" rather than guessing a location.'}
        </p>
      </S>

      <S h={bn ? 'পছন্দ ও নিয়ন্ত্রণ' : 'Choice & control'}>
        <p>
          {bn
            ? 'আপনার ব্রাউজার যদি Do Not Track (DNT) বা Global Privacy Control (GPC) সংকেত পাঠায়, তবে আমরা পেজভিউ রেকর্ড করি না। ব্রাউজার সাইট ডেটা (localStorage/sessionStorage) মুছে দিলে র‍্যান্ডম দর্শক আইডি রিসেট হয়। স্বয়ংক্রিয় বট ও ক্রলার ট্রাফিকও গণনা থেকে বাদ দেওয়া হয়।'
            : 'If your browser sends a Do Not Track (DNT) or Global Privacy Control (GPC) signal, we do not record the pageview. Clearing site data in your browser (localStorage/sessionStorage) resets the random visitor identifier. Automated bots and crawlers are excluded from counts.'}
        </p>
      </S>

      <S h={bn ? 'সংরক্ষণ সময় ও নিরাপত্তা' : 'Retention & security'}>
        <p>
          {bn
            ? 'বিশ্লেষণ রেকর্ড ডিফল্টভাবে ১৮০ দিন পর স্বয়ংক্রিয়ভাবে মুছে ফেলা হয় (সার্ভার সেটিংসে পরিবর্তনযোগ্য)। শুধু অ্যাডমিন-অনুমোদিত কর্মীরা সমষ্টিগত প্রতিবেদন দেখতে পারেন; প্রতিবেদনে হ্যাশ করা দর্শক আইডি প্রকাশ করা হয় না।'
            : 'Analytics events are automatically pruned after 180 days by default (configurable in server settings). Only authenticated admin users can view aggregate reports; hashed visitor identifiers are not exposed in reports.'}
        </p>
      </S>

      <p className="mt-8 text-sm leading-relaxed text-[var(--muted)]">
        <Link href="/editorial-policy" className="font-medium text-[var(--accent)] underline">{bn ? 'সম্পাদকীয় নীতি' : 'Editorial policy'}</Link>
        {' · '}
        <Link href="/contact" className="font-medium text-[var(--accent)] underline">{bn ? 'যোগাযোগ' : 'Contact'}</Link>
      </p>
    </div>
  );
}
