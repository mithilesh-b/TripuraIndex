import { AudioLines, Flower2, Mountain, Soup } from 'lucide-react';
import type { Lang } from '@/lib/i18n';

const banners = [
  {
    image: '/local-offers/momos.webp',
    brand: 'Steam Basket',
    icon: Soup,
    colors: 'bg-[#ffc000] text-[#532100]',
    en: { title: 'Momo Mondays', offer: 'Two plates for ₹149' },
    bn: { title: 'সোমবারের মোমো', offer: 'দুই প্লেট মাত্র ₹১৪৯' },
  },
  {
    image: '/local-offers/hills.webp',
    brand: 'Cloudline Stays',
    icon: Mountain,
    colors: 'bg-[#74bef8] text-[#082e47]',
    en: { title: 'Jampui Hills', offer: 'Stays from ₹1,499 a night' },
    bn: { title: 'জাম্পুই পাহাড়', offer: 'প্রতি রাত ₹১,৪৯৯ থেকে' },
  },
  {
    image: '/local-offers/weaves.webp',
    brand: 'Tantu Looms',
    icon: Flower2,
    colors: 'bg-[#480011] text-[#fff0cf]',
    en: { title: 'Tripura weaves', offer: '20% off handwoven stoles' },
    bn: { title: 'ত্রিপুরার তাঁত', offer: 'হাতে বোনা স্টোলে ২০% ছাড়' },
  },
  {
    image: '/local-offers/audio.webp',
    brand: 'Pulse Audio',
    icon: AudioLines,
    colors: 'bg-[#dfbffa] text-[#35144f]',
    en: { title: 'Go wireless', offer: 'Headphones from ₹999' },
    bn: { title: 'তারহীন সুর', offer: 'হেডফোন ₹৯৯৯ থেকে' },
  },
];

export default function SampleBanners({ lang, compact = false }: { lang: Lang; compact?: boolean }) {
  return (
    <section aria-labelledby="sample-offers-title" className={compact ? undefined : 'mb-4'}>
      <h2 id="sample-offers-title" className="mb-3 text-center text-xs font-medium uppercase tracking-[0.08em] text-slate-600 dark:text-slate-300">
        {lang === 'bn' ? 'নমুনা বিজ্ঞাপন' : 'Sample advertisements'}
      </h2>
      <ul className={compact ? 'grid grid-cols-2 gap-2.5 sm:gap-3' : 'grid grid-cols-1 gap-3 min-[375px]:grid-cols-2 sm:gap-5 lg:grid-cols-4'}>
        {banners.map(({ brand, image, colors, icon: Icon, ...copy }) => (
          <li key={brand} className={`sample-banner group relative isolate overflow-hidden [container-type:inline-size] ${compact ? 'aspect-[4/5] min-[900px]:aspect-[5/4]' : 'aspect-square min-[375px]:max-[500px]:aspect-[4/5]'} ${colors}`}>
            <img src={image} alt="" width={720} height={720} loading="lazy"
              className="sample-banner__image absolute inset-0 -z-10 h-full w-full object-cover" />
            <div className="p-[6%]">
              <p lang="en" className="flex items-center gap-1.5 text-[clamp(10px,4cqw,13px)] font-bold uppercase leading-tight tracking-wider">
                <Icon aria-hidden="true" className="size-[1.35em]" />{brand}
              </p>
              <h3 className="mt-[3%] text-[clamp(15px,9cqw,36px)] font-bold leading-tight tracking-tight">
                {copy[lang].title}
              </h3>
              <p className="mt-[1%] text-[clamp(11px,5cqw,18px)] font-medium leading-tight">
                {copy[lang].offer}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
