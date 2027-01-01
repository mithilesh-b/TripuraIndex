const API = ((process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === 'development' ? 'http://localhost:8000' : '')).replace(/\/+$/, ''));
export function getToken(): string | null { try { return localStorage.getItem('ti_token') || sessionStorage.getItem('ti_token'); } catch { return null; } }
export function saveToken(t: string, remember = true) { try { if (remember) { localStorage.setItem('ti_token', t); sessionStorage.removeItem('ti_token'); } else { sessionStorage.setItem('ti_token', t); localStorage.removeItem('ti_token'); } } catch {} }
export function clearToken() { try { localStorage.removeItem('ti_token'); sessionStorage.removeItem('ti_token'); } catch {} }
export function safeNext(): string { try { const n = new URLSearchParams(location.search).get('next'); return n && n.startsWith('/') && !n.startsWith('//') ? n : '/account'; } catch { return '/account'; } }
export async function postAuth(path: string, body: any) { const r = await fetch(API + path, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.detail || 'Something went wrong. Please try again.'); return j; }
export const AUTH_STRINGS = {
  en: {
    welcomeBack: 'Sign in to Tripura Index',
    welcomeSub: 'Use Google or Facebook to save jobs, set deadline reminders and manage your account.',
    createTitle: 'Create your free account',
    createSub: 'Continue with Google or Facebook. News, jobs, recruitment calendar and district dashboards stay free.',
    orContinue: 'Continue with',
    google: 'Continue with Google',
    facebook: 'Continue with Facebook',
    noAccount: 'New to Tripura Index?',
    haveAccount: 'Already have an account?',
    login: 'Sign in',
    register: 'Create free account',
    terms: 'By continuing you agree to the Terms and understand your data is used only for your account (bookmarks, alerts, preferences).',
    free: '100% free account',
    freeNote: 'Sign in with Google or Facebook to unlock saved items, deadline reminders, district preferences and advertiser tools — all free.',
    benefits: ['Free forever — news, jobs & calendar with no paywall', 'Saved jobs, articles & deadline reminders', 'Your districts, language & preferences', 'Place advertisements & manage promotions'],
    notConfigured: 'Google and Facebook sign-in activate here once the site owner adds the provider credentials.',
    continueFree: 'Continue browsing — it\'s free',
  },
  bn: {
    welcomeBack: 'Tripura Index-এ সাইন ইন করুন',
    welcomeSub: 'Google বা Facebook দিয়ে সাইন ইন করে চাকরি সংরক্ষণ করুন, সময়সীমার রিমাইন্ডার সেট করুন ও অ্যাকাউন্ট পরিচালনা করুন।',
    createTitle: 'আপনার বিনামূল্যের অ্যাকাউন্ট খুলুন',
    createSub: 'Google বা Facebook দিয়ে এগিয়ে যান। সংবাদ, চাকরি, নিয়োগ ক্যালেন্ডার ও জেলা ড্যাশবোর্ড সবসময় বিনামূল্যে।',
    orContinue: 'চালিয়ে যান',
    google: 'Google দিয়ে চালিয়ে যান',
    facebook: 'Facebook দিয়ে চালিয়ে যান',
    noAccount: 'Tripura Index-এ নতুন?',
    haveAccount: 'ইতিমধ্যে অ্যাকাউন্ট আছে?',
    login: 'সাইন ইন',
    register: 'বিনামূল্যের অ্যাকাউন্ট খুলুন',
    terms: 'এগিয়ে যাওয়ার মাধ্যমে আপনি শর্তাবলিতে সম্মত হচ্ছেন এবং আপনার তথ্য কেবল আপনার অ্যাকাউন্টের (বুকমার্ক, অ্যালার্ট, পছন্দ) জন্য ব্যবহৃত হবে।',
    free: '১০০% বিনামূল্যের অ্যাকাউন্ট',
    freeNote: 'Google বা Facebook দিয়ে সাইন ইন করুন — সংরক্ষিত আইটেম, সময়সীমার রিমাইন্ডার, জেলার পছন্দ ও বিজ্ঞাপন টুল সব বিনামূল্যে।',
    benefits: ['সর্বদা বিনামূল্যে — সংবাদ, চাকরি ও ক্যালেন্ডার, কোনো পেওয়াল নেই', 'সংরক্ষিত চাকরি, নিবন্ধ ও সময়সীমার রিমাইন্ডার', 'আপনার জেলা, ভাষা ও পছন্দ', 'বিজ্ঞাপন দিন ও প্রোমোশন পরিচালনা করুন'],
    notConfigured: 'সাইটের মালিক Google ও Facebook-এর শংসাপত্র যোগ করলে এখানে সাইন-ইন সক্রিয় হবে।',
    continueFree: 'ব্রাউজ করতে থাকুন — এটি বিনামূল্যে',
  },
};
export type AuthLang = 'en' | 'bn';
