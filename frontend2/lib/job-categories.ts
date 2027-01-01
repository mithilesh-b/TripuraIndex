export const JOB_CATEGORIES = [
  { id: 'tripura-government', title: 'Tripura Govt Jobs', titleBn: 'ত্রিপুরা সরকারি চাকরি', option: 'Tripura Govt Jobs', description: 'TPSC, JRBT, Finance, Revenue & Secretariat', descriptionBn: 'টিপিএসসি, জেআরবিটি, অর্থ, রাজস্ব ও সচিবালয়', unit: 'Active', unitBn: 'সক্রিয়' },
  { id: 'central-government', title: 'Central Govt Jobs', titleBn: 'কেন্দ্রীয় সরকারি চাকরি', option: 'Central Govt Jobs', description: 'UPSC, SSC, Railways & central institutions', descriptionBn: 'ইউপিএসসি, এসএসসি, রেল ও কেন্দ্রীয় প্রতিষ্ঠান', unit: 'Active', unitBn: 'সক্রিয়' },
  { id: 'police-defence', title: 'Police & Defence', titleBn: 'পুলিশ ও প্রতিরক্ষা', option: 'Police & Defence', description: 'Tripura Police, TSR Battalions & CAPF', descriptionBn: 'ত্রিপুরা পুলিশ, টিএসআর ব্যাটালিয়ন ও সিএপিএফ', unit: 'Active', unitBn: 'সক্রিয়' },
  { id: 'teaching', title: 'Teaching & Faculty', titleBn: 'শিক্ষকতা ও অধ্যাপনা', option: 'Teaching (TRBT & TET)', description: 'TRBT, TET, PGT, TGT & universities', descriptionBn: 'টিআরবিটি, টেট, পিজিটি, টিজিটি ও বিশ্ববিদ্যালয়', unit: 'Active', unitBn: 'সক্রিয়' },
  { id: 'results', title: 'Results & Answer Keys', titleBn: 'ফলাফল ও উত্তরসূচি', option: 'Results & Merit Lists', description: 'Merit lists, cut-off marks & scorecards', descriptionBn: 'মেধা তালিকা, কাট-অফ নম্বর ও স্কোরকার্ড', unit: 'Updates', unitBn: 'আপডেট' },
  { id: 'admit-cards', title: 'Admit Cards & Hall Tickets', titleBn: 'অ্যাডমিট কার্ড ও প্রবেশপত্র', option: 'Admit Cards', description: 'Official admit cards and interview call letters', descriptionBn: 'অফিসিয়াল অ্যাডমিট কার্ড ও সাক্ষাৎকারের ডাকপত্র', unit: 'Available', unitBn: 'উপলব্ধ' },
  { id: 'education', title: 'Education & Scholarships', titleBn: 'শিক্ষা ও বৃত্তি', option: 'Education & Scholarships', description: 'Scholarships, admissions & education notices', descriptionBn: 'বৃত্তি, ভর্তি ও শিক্ষার বিজ্ঞপ্তি', unit: 'Updates', unitBn: 'আপডেট' },
  { id: 'private', title: 'Private & Walk-ins', titleBn: 'বেসরকারি চাকরি ও ওয়াক-ইন', option: 'Private & Walk-ins', description: 'Private vacancies, job fairs & walk-in interviews', descriptionBn: 'বেসরকারি শূন্যপদ, চাকরির মেলা ও সরাসরি সাক্ষাৎকার', unit: 'Active', unitBn: 'সক্রিয়' },
] as const;

export const JOB_FILTER_CATEGORIES = JOB_CATEGORIES.filter(category => category.id !== 'education');
export type JobCategoryId = typeof JOB_CATEGORIES[number]['id'];
export type JobCategoryCounts = Partial<Record<JobCategoryId, number>>;

export const JOB_SECTIONS = [
  { id: 'all', title: 'All Jobs', titleBn: 'সব চাকরি', short: 'All Jobs', shortBn: 'সব চাকরি', path: '/jobs', category: '' },
  {
    id: 'tripura-government', title: 'Tripura Government Jobs', titleBn: 'ত্রিপুরা সরকারি চাকরি',
    short: 'Tripura Government', shortBn: 'ত্রিপুরা সরকারি', path: '/jobs/tripura-government', category: 'tripura-government',
    description: 'State government recruitment notices in Tripura, including TPSC, JRBT, TRBT and department vacancies with official source links.',
    descriptionBn: 'ত্রিপুরা সরকারের নিয়োগ বিজ্ঞপ্তি, টিপিএসসি, জেআরবিটি, টিআরবিটি ও দপ্তরের শূন্যপদের তথ্য অফিসিয়াল উৎস লিংকসহ।',
  },
  {
    id: 'tripura-private', title: 'Tripura Private Jobs', titleBn: 'ত্রিপুরা বেসরকারি ও ওয়াক-ইন চাকরি',
    short: 'Tripura Private', shortBn: 'ত্রিপুরা বেসরকারি', path: '/jobs/tripura-private', category: 'private',
    description: 'Private-sector vacancies, job fairs and walk-in interviews in Tripura with deadlines and source links.',
    descriptionBn: 'ত্রিপুরার বেসরকারি শূন্যপদ, চাকরির মেলা ও সরাসরি সাক্ষাৎকারের তথ্য, শেষ তারিখ ও উৎস লিংকসহ।',
  },
  {
    id: 'central-government', title: 'Central Government Jobs', titleBn: 'কেন্দ্রীয় সরকারি চাকরি',
    short: 'Central Government', shortBn: 'কেন্দ্রীয় সরকারি', path: '/jobs/central-government', category: 'central-government',
    description: 'Central government and central institution recruitment notices relevant to Tripura candidates, with official links and deadlines.',
    descriptionBn: 'ত্রিপুরার প্রার্থীদের জন্য কেন্দ্রীয় সরকার ও কেন্দ্রীয় প্রতিষ্ঠানের নিয়োগ বিজ্ঞপ্তি, অফিসিয়াল লিংক ও শেষ তারিখসহ।',
  },
] as const;

export type JobSectionId = typeof JOB_SECTIONS[number]['id'];

export function getJobSection(id: string | undefined | null) {
  return JOB_SECTIONS.find(section => section.id === id);
}

export function jobSectionForCategory(category: string | undefined | null) {
  if (!category) return undefined;
  return JOB_SECTIONS.find(section => section.category === category);
}

const SECTION_BY_CATEGORY: Partial<Record<JobCategoryId, string>> = {
  'tripura-government': '/jobs/tripura-government',
  'central-government': '/jobs/central-government',
  private: '/jobs/tripura-private',
};

export function jobCategoryHref(category: typeof JOB_CATEGORIES[number]) {
  if (category.id === 'education') return '/education';
  if (SECTION_BY_CATEGORY[category.id]) return SECTION_BY_CATEGORY[category.id] as string;
  const params = new URLSearchParams({ category: category.id });
  return `/jobs?${params}#job-listings`;
}
