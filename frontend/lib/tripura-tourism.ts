import newsPhotos from './news-photos.json';
import tourismPhotos from './tourism-photos.json';

export const tourismDirectory = 'https://ttdcl.tripura.cloud/destination.php';
const officialSpot = (id: number) => `https://ttdcl.tripura.cloud/single-tour.php?id=${id}`;
const palace = newsPhotos.find(photo => photo.id === 'tripura')!;

type PlacePhoto = {
  src: string;
  alt: string;
  author: string;
  license: string;
  licenseUrl: string;
  source: string;
};

type Place = {
  slug: string;
  title: string;
  titleBn: string;
  area: string;
  areaBn: string;
  district: string;
  description: string;
  descriptionBn: string;
  source: string;
  photo: PlacePhoto;
};

export const featuredPlaces: Place[] = [
  {
    slug: 'ujjayanta-palace', title: 'Ujjayanta Palace', titleBn: 'উজ্জয়ন্ত প্রাসাদ',
    area: 'Agartala, West Tripura', areaBn: 'আগরতলা, পশ্চিম ত্রিপুরা', district: 'west-tripura',
    description: 'The former royal palace in central Agartala now houses the Tripura State Museum.',
    descriptionBn: 'আগরতলার কেন্দ্রস্থলের এই প্রাক্তন রাজপ্রাসাদে এখন ত্রিপুরা রাজ্য জাদুঘর রয়েছে।',
    source: officialSpot(1),
    photo: { ...palace, alt: palace.description, source: palace.sourcePage },
  },
  {
    slug: 'neermahal', title: 'Neermahal', titleBn: 'নীরমহল',
    area: 'Melaghar, Sepahijala', areaBn: 'মেলাঘর, সিপাহীজলা', district: 'sepahijala',
    description: 'A former summer palace built in Rudrasagar Lake. The palace grounds include a royal residence and an open-air theatre.',
    descriptionBn: 'রুদ্রসাগর হ্রদের মাঝে নির্মিত রাজপরিবারের গ্রীষ্মকালীন প্রাসাদ। এখানে রাজকীয় আবাস ও মুক্তমঞ্চ রয়েছে।',
    source: officialSpot(8), photo: tourismPhotos.neermahal,
  },
  {
    slug: 'unakoti', title: 'Unakoti', titleBn: 'ঊনকোটি',
    area: 'Near Kailashahar, Unakoti', areaBn: 'কৈলাসহরের কাছে, ঊনকোটি', district: 'unakoti',
    description: 'A Shaivite pilgrimage and archaeological site known for monumental faces and figures carved into rock.',
    descriptionBn: 'পাথরে খোদাই করা বিশাল মুখ ও দেবমূর্তির জন্য পরিচিত শৈব তীর্থ ও প্রত্নস্থল।',
    source: officialSpot(3), photo: tourismPhotos.unakoti,
  },
  {
    slug: 'tripura-sundari', title: 'Tripura Sundari Temple', titleBn: 'ত্রিপুরাসুন্দরী মন্দির',
    area: 'Matabari, Udaipur, Gomati', areaBn: 'মাতাবাড়ি, উদয়পুর, গোমতী', district: 'gomati',
    description: 'Also known as Matabari, this hilltop temple in Udaipur is an important Shakti Peetha near the Kalyan Sagar pond.',
    descriptionBn: 'উদয়পুরের এই পাহাড়চূড়ার মন্দির মাতাবাড়ি নামেও পরিচিত। কল্যাণসাগরের পাশে অবস্থিত এটি একটি গুরুত্বপূর্ণ শক্তিপীঠ।',
    source: officialSpot(2), photo: tourismPhotos['tripura-sundari'],
  },
  {
    slug: 'jampui-hills', title: 'Jampui Hills', titleBn: 'জম্পুই পাহাড়',
    area: 'Vanghmun, North Tripura', areaBn: 'ভাংমুন, উত্তর ত্রিপুরা', district: 'north-tripura',
    description: 'A hill range along the Mizoram border, with viewpoints and ridge villages such as Vanghmun.',
    descriptionBn: 'মিজোরাম সীমান্তের এই পাহাড়শ্রেণিতে রয়েছে ভাংমুনের মতো পাহাড়ি গ্রাম ও দর্শনীয় ভিউপয়েন্ট।',
    source: officialSpot(7), photo: tourismPhotos['jampui-hills'],
  },
  {
    slug: 'chabimura', title: 'Chabimura', titleBn: 'ছবিমুড়া',
    area: 'Near Amarpur, Gomati', areaBn: 'অমরপুরের কাছে, গোমতী', district: 'gomati',
    description: 'Also known as Devtamura, this stretch of the Gomati River is known for rock carvings on its steep banks.',
    descriptionBn: 'দেবতামুড়া নামেও পরিচিত গোমতী নদীর এই অংশের খাড়া পাড়ে পাথরে খোদাই করা মূর্তি দেখা যায়।',
    source: 'https://www.incredibleindia.gov.in/en/trips/trip-listing/tripura-a-week-in-the-crown-of-the-east',
    photo: tourismPhotos.chabimura,
  },
  {
    slug: 'dumboor-lake', title: 'Dumboor Lake', titleBn: 'ডম্বুর হ্রদ',
    area: 'Gandacherra, Dhalai', areaBn: 'গণ্ডাছড়া, ধলাই', district: 'dhalai',
    description: 'A large lake with wooded islands in the Gandacherra area. It is one of the announced Unity Promo Fest destinations.',
    descriptionBn: 'গণ্ডাছড়া এলাকার এই বিস্তৃত হ্রদে রয়েছে বনাচ্ছাদিত দ্বীপ। এটি ইউনিটি প্রোমো ফেস্টের ঘোষিত গন্তব্যগুলির একটি।',
    source: officialSpot(50), photo: tourismPhotos['dumboor-lake'],
  },
  {
    slug: 'sepahijala-wildlife', title: 'Sepahijala Wildlife Sanctuary', titleBn: 'সিপাহীজলা বন্যপ্রাণী অভয়ারণ্য',
    area: 'Sepahijala', areaBn: 'সিপাহীজলা', district: 'sepahijala',
    description: 'A protected forest with a zoological park. The sanctuary is known for its primates, including spectacled langurs.',
    descriptionBn: 'চিড়িয়াখানাসহ একটি সংরক্ষিত বন। চশমাপরা হনুমানসহ বিভিন্ন প্রাইমেটের জন্য অভয়ারণ্যটি পরিচিত।',
    source: officialSpot(18), photo: tourismPhotos['sepahijala-wildlife'],
  },
  {
    slug: 'bhubaneswari', title: 'Bhubaneswari Temple', titleBn: 'ভুবনেশ্বরী মন্দির',
    area: 'Udaipur, Gomati', areaBn: 'উদয়পুর, গোমতী', district: 'gomati',
    description: 'A historic temple on the Gomati River in Udaipur, near the ruins of the former royal palace.',
    descriptionBn: 'উদয়পুরে গোমতী নদীর পাড়ের ঐতিহাসিক মন্দির। কাছেই পুরনো রাজপ্রাসাদের ধ্বংসাবশেষ।',
    source: officialSpot(42), photo: tourismPhotos.bhubaneswari,
  },
  {
    slug: 'chaturdash-devta', title: 'Chaturdash Devta Temple', titleBn: 'চতুর্দশ দেবতার মন্দির',
    area: 'Khayerpur, West Tripura', areaBn: 'খয়েরপুর, পশ্চিম ত্রিপুরা', district: 'west-tripura',
    description: 'The Temple of the Fourteen Gods in Old Agartala hosts Tripura’s annual Kharchi Puja.',
    descriptionBn: 'পুরনো আগরতলার চতুর্দশ দেবতার এই মন্দিরে প্রতিবছর খার্চি পূজা হয়।',
    source: officialSpot(10), photo: tourismPhotos['chaturdash-devta'],
  },
];

const pressSchedule = 'https://www.indiatodayne.in/amp/tripura/story/papon-monali-thakur-ankit-tiwari-to-headline-tripuras-unity-promo-fest-2026-1483681-2026-12-04';
const finaleSchedule = 'https://www.northeastherald.in/tripura/tripura-to-organise-unity-promo-fest-2026-at-eight-locations-papon-neeti-mohan-among-star-attractions';
export const organizerChannel = 'https://www.youtube.com/channel/UCciv8j9Uhjv9-PLX8MDrRpQ';
export const festivalReviewedOn = '2026-12-21';
export const festivalStart = '2026-12-16';
export const festivalEnd = '2027-01-18';

type FestivalStop = {
  date: string;
  location: string;
  locationBn: string;
  area?: string;
  areaBn?: string;
  performer?: string;
  performerBn?: string;
  venue?: string;
  venueBn?: string;
  time?: string;
  timeBn?: string;
  source: string;
};

export const festivalStops: FestivalStop[] = [
  {
    date: festivalStart, location: 'Udaipur', locationBn: 'উদয়পুর', area: 'Gomati', areaBn: 'গোমতী',
    performer: 'Sachet–Parampara', performerBn: 'সচেত–পরম্পরা',
    venue: 'Sports Complex Ground', venueBn: 'স্পোর্টস কমপ্লেক্স মাঠ', time: '5:00 pm IST', timeBn: 'বিকেল ৫টা (ভারতীয় সময়)',
    source: 'https://tripurachronicle.in/local-news/unity-promo-fest-2026-to-begin-at-udaipur-on-december-16-cm-dr-manik-saha-to-inaugurate/',
  },
  {
    date: '2026-12-18', location: 'Jampui Hills', locationBn: 'জম্পুই পাহাড়', area: 'North Tripura', areaBn: 'উত্তর ত্রিপুরা',
    venue: 'Vanghmun Ground', venueBn: 'ভাংমুন মাঠ', performer: 'Artists from Mizoram and local performers',
    performerBn: 'মিজোরাম ও স্থানীয় শিল্পীরা',
    source: 'https://www.tripurastarnews.com/unity-promo-fest-2026-at-jampui-hills-tourism-minister-sushanta-chowdhury-inaugurates/',
  },
  {
    date: '2026-12-26', location: 'Belonia', locationBn: 'বেলোনিয়া', area: 'South Tripura', areaBn: 'দক্ষিণ ত্রিপুরা',
    performer: 'Monali Thakur', performerBn: 'মোনালি ঠাকুর', source: pressSchedule,
  },
  {
    date: '2026-12-29', location: 'Dumboor', locationBn: 'ডম্বুর', area: 'Dhalai', areaBn: 'ধলাই',
    performer: 'A Northeast artist was announced without a name', performerBn: 'উত্তর-পূর্বের একজন শিল্পীর কথা ঘোষণা করা হয়েছে। নাম নিশ্চিত হয়নি।',
    source: pressSchedule,
  },
  {
    date: '2027-01-03', location: 'Unakoti', locationBn: 'ঊনকোটি',
    performer: 'Neeti Mohan', performerBn: 'নীতি মোহন', source: pressSchedule,
  },
  {
    date: '2027-01-06', location: 'Khumulwng', locationBn: 'খুমুলুঙ',
    performer: 'Ankit Tiwari', performerBn: 'অঙ্কিত তিওয়ারি', source: pressSchedule,
  },
  {
    date: '2027-01-09', location: 'Neermahal', locationBn: 'নীরমহল', area: 'Melaghar, Sepahijala', areaBn: 'মেলাঘর, সিপাহীজলা',
    performer: 'Sourendro Mullick and Soumyojit Das', performerBn: 'সৌরেন্দ্র মল্লিক ও সৌম্যজিৎ দাস',
    source: 'https://tripuratribune.in/tribunenews/tripura-gears-up-for-unity-promo-fest-2-0-several-bollywood-singers-to-perform-live-3074.html',
  },
  {
    date: festivalEnd, location: 'Agartala finale', locationBn: 'আগরতলায় সমাপনী অনুষ্ঠান', area: 'West Tripura', areaBn: 'পশ্চিম ত্রিপুরা',
    performer: 'Papon', performerBn: 'পাপন', venue: 'Swami Vivekananda Maidan', venueBn: 'স্বামী বিবেকানন্দ ময়দান',
    source: finaleSchedule,
  },
];
