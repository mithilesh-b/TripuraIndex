import library from './news-photos.json';

const licenses: Record<string, string> = {
  'CC0': 'https://creativecommons.org/publicdomain/zero/1.0/',
  'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/',
};

// Only this checked-in, reviewed library is eligible here. Publisher photos are
// handled separately, and only after validated bytes have been stored locally;
// a raw image_url or database permission flag is never enough to hotlink one.
export const newsPhotos = library.filter(photo =>
  Object.hasOwn(licenses, photo.license) &&
  photo.licenseUrl.replace(/\/deed\.[a-z_-]+$/, '').replace(/\/$/, '') === licenses[photo.license].replace(/\/$/, '') &&
  photo.sourcePage.startsWith('https://commons.wikimedia.org/wiki/File:') &&
  ['.jpg','.png'].some(extension=>photo.src===`/news-photos/${photo.id}${extension}`) && /^[a-z-]+$/.test(photo.id) &&
  /^[a-f0-9]{64}$/.test(photo.sha256) && !!photo.author && photo.illustrative === true
);

export function getFallbackNewsPhoto() {
  return newsPhotos.find(photo => photo.id === 'tripura') || newsPhotos[0];
}

export function getNewsPhoto(story: {category?: string; title?: string; title_bn?: string}) {
  const text = `${story.title || ''} ${story.title_bn || ''}`.normalize('NFKC').toLowerCase();
  let topic: string | undefined;
  // Match named subjects before broader categories. Never assign the palace to
  // an unrelated Tripura headline, or match "rain" inside "training"/"brain".
  if (/\bujjayanta\b|\bujjayantha\b|উজ্জয়ন্ত|উজ্জয়ন্ত/.test(text)) topic='tripura';
  else if (/\bbamboo\b|বাঁশ/.test(text)) topic='environment';
  else if (/\b(?:hospital|medical|health|nurses?|stethoscope|clinic|healthcare)\b|হাসপাতাল|স্বাস্থ্য|চিকিৎস|নার্স/.test(text)) topic='health';
  else if (/\b(?:school|teachers?|university|scholarship|examinations?|students?|textbooks?|library|classroom|education)\b|শিক্ষা|পরীক্ষা|বিদ্যালয়|বিদ্যালয়|বিশ্ববিদ্যাল|পড়ুয়া|পড়ুয়া|পাঠ্যবই/.test(text)) topic='education';
  else if (/\b(?:software|computers?|keyboards?|digital|cybersecurity|programming)\b|ডিজিটাল|কম্পিউটার|সাইবার/.test(text)) topic='technology';
  else if (/\b(?:rain|rainfall|weather|temperature|monsoon)\b|বৃষ্টি|আবহাওয়া|আবহাওয়া|তাপমাত্রা/.test(text)) topic='weather';
  else if(story.category==='education') topic='education';
  else if(story.category==='health') topic='health';
  else if(story.category==='technology') topic='technology';
  return topic ? newsPhotos.find(photo => photo.id === topic) : undefined;
}
