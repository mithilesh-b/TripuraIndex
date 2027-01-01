import type { Story } from './shared';

const urgent = /\b(?:warnings?|evacuat\w*|emergency|floods?|landslides?|cyclone|outbreak|curfew|closures?|closed|suspended|disruption|shutdown|power cut|red alert|orange alert)\b|সতর্কতা|জরুরি|বন্যা|ভূমিধস|ঘূর্ণিঝড়|কারফিউ|বন্ধ ঘোষণা/iu;
const services = /\b(?:recruitment|vacancies|deadlines?|exams?|examinations?|scholarships?|admissions?|hospitals?|ration|pensions?|housing|drinking water|elections?|budget|cabinet approves)\b|নিয়োগ|চাকরি|পরীক্ষা|বৃত্তি|ভর্তি|হাসপাতাল|রেশন|পেনশন|পানীয় জল|নির্বাচন|বাজেট/u;
const publicInterest = new Set(['public-safety','public-announcements','employment','health','education','infrastructure']);
const local = /\b(?:tripura|agartala)\b|ত্রিপুরা|আগরতলা/iu;

// A point is worth one hour of recency. Even an urgent notice cannot
// permanently displace newer reporting. Preserve feed order on equal scores.
export function topStories(items: Story[], now = Date.now()) {
  const ranked = items.map((story, index) => {
    const text = [story.title, story.title_bn].filter(Boolean).join(' ').normalize('NFC').toLowerCase();
    const date = Date.parse(story.published_at || story.created_at || '');
    const age = Number.isFinite(date) ? Math.max(0, (now - date) / 3600000) : index;
    const priority = urgent.test(text) ? 30 : services.test(text) ? 16 : publicInterest.has(story.category || '') ? 8 : 0;
    const score = priority + (story.district_slug || local.test(text) ? 6 : 0) - age;
    return { story, score };
  }).sort((a, b) => b.score - a.score);

  const seen = new Set<string>();
  const selected: Story[] = [];
  for (const {story} of ranked) {
    const keys = [`id:${story.id}`, `slug:${story.slug}`, story.canonical_url || story.source_url,
      ...[story.title, story.title_bn].map(title => title?.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, ''))]
      .filter((key): key is string => Boolean(key));
    if (keys.some(key => seen.has(key))) continue;
    keys.forEach(key => seen.add(key));
    selected.push(story);
    // Lead carousel (3) + top-8 sidebar.
    if (selected.length === 11) break;
  }
  return selected;
}
