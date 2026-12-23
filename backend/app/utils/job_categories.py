"""Recruitment browsing categories derived from published notification metadata.

Sectors may overlap (a TRBT vacancy is both Tripura government and teaching).
Results/admit cards are updates, not open vacancies. Unknown deadlines never count
as verified active vacancies. An editor can override inference through evidence.
"""
import datetime
import re
from urllib.parse import urlparse

JOB_CATEGORIES = (
    "tripura-government", "central-government", "police-defence", "teaching",
    "results", "admit-cards", "private",
)
SECTORS = set(JOB_CATEGORIES) - {"results", "admit-cards"}


def _matches(pattern, text):
    return bool(re.search(pattern, text, re.IGNORECASE))


def _host(url):
    try:
        return urlparse(url or "").hostname or ""
    except ValueError:
        return ""


def notice_type(job):
    evidence = job.evidence if isinstance(job.evidence, dict) else {}
    override = evidence.get("notice_type")
    # Previously imported notices stored "recruitment" as a catch-all.
    # Re-evaluate that default while preserving explicit editorial decisions.
    auto_default = override == "recruitment" and evidence.get("ingestion_item_id") and not evidence.get("notice_type_locked")
    if override in ("recruitment", "result", "admit-card") and not auto_default:
        return override
    if evidence.get("job_category") in ("results", "admit-cards"):
        return "result" if evidence["job_category"] == "results" else "admit-card"
    title = f"{job.title or ''} {getattr(job, 'post_name', '') or ''}"
    if _matches(r"\b(admit[\s-]*cards?|hall[\s-]*tickets?|call[\s-]*letters?|(?:provisional |interview )?admission certificates?)\b|প্রবেশপত্র|অ্যাডমিট", title):
        return "admit-card"
    if _matches(r"^(?:[TF]AK,\s*SUBJECT OPTION|Eligible list for|Recommendation \(in pursuance)", title):
        return "result"
    if _matches(r"\b(results?|answer[\s-]*keys?|merit[\s-]*lists?|score[\s-]*cards?|cut[\s-]*offs?|selection lists?|(?:provisionally )?selected (?:and waitlisted )?candidates|candidates selected|recommendation lists?|list of recommended|list of provisionally eligible candidates)\b|ফলাফল|মেধা তালিকা|উত্তরপত্র", title):
        return "result"
    return "recruitment"


def job_categories(job):
    stage = notice_type(job)
    if stage != "recruitment":
        return ["results" if stage == "result" else "admit-cards"]
    evidence = job.evidence if isinstance(job.evidence, dict) else {}
    override = evidence.get("job_category")
    if override in SECTORS:
        return [override]

    text = f"{job.title or ''} {getattr(job, 'title_bn', '') or ''} {job.organization or ''} {getattr(job, 'post_name', '') or ''}"
    hosts = " ".join(_host(getattr(job, field, None)) for field in ("source_url", "notification_url", "apply_url"))
    categories = []
    central = _matches(r"\b(upsc|ssc|rrb|railways?|capf|crpf|bsf|cisf|itbp|ssb|indian army|indian navy|indian air force|central government|central govt|union public service commission|staff selection commission|tripura university|nit agartala|government of india|govt\.? of india|indian post(?:al)? service|india post|department of posts|railway recruitment board|central armed police forces|indian coast guard|drdo|isro|aiims|kvs|navodaya vidyalaya samiti|kendriya vidyalaya sangathan|assam rifles|national institute of technology agartala)\b|কেন্দ্রীয় সরকার|ভারত সরকার|ভারতীয় রেল|ইউপিএসসি|এসএসসি", text) or _matches(r"(?:^|[ .])(upsc|upsconline|ssc|rrb[a-z]*|indianrailways|joinindianarmy|joinindiannavy|agnipathvayu|drdo|isro|indiapost|indiapostgdsonline|bsf|crpf|cisf|itbp|ssb|mha|kvsangathan)\.(?:gov|nic)\.in\b", hosts)
    central = central or _matches(r"(?:^|[ .])(?:tripurauniv|nita)\.ac\.in(?: |$)", hosts)
    private = job.job_type == "private"
    if not private:
        if central:
            categories.append("central-government")
        elif _matches(r"\b(tripura|tpsc|jrbt|trbt|tsr)\b|ত্রিপুরা|টিপিএসসি|জেআরবিটি|টিআরবিটি", text) or _matches(r"(?:^|[ .])(?:tripura\.(?:gov|nic)\.in|tpsc\.onlinetripura\.in|jrbtripura\.com|recruitment\.industriestripura\.in)(?: |$)", hosts):
            categories.append("tripura-government")
        if _matches(r"\b(police|defen[cs]e|constables?|rifles|army|navy|air force|capf|crpf|bsf|cisf|itbp|ssb|tsr)\b|পুলিশ", text):
            categories.append("police-defence")
    if _matches(r"\b(teaching|teachers?|faculty|professors?|lecturers?|trbt|trb|t[\s-]?tet|tet|pgt|tgt|ugt|gt)\b|শিক্ষক|অধ্যাপক", text):
        categories.append("teaching")
    if private or _matches(r"\b(walk[\s-]*ins?|job[\s-]*fairs?)\b", text):
        categories.append("private")
    return categories


def is_active(job, today=None):
    today = today or datetime.date.today()
    return bool(job.status == "published" and notice_type(job) == "recruitment"
                and job.deadline and job.deadline >= today
                and (not job.application_start or job.application_start <= today))


def category_statistics(jobs, today=None):
    counts = {category: 0 for category in JOB_CATEGORIES}
    totals = counts.copy()
    for job in jobs:
        if job.status != "published":
            continue
        for category in job_categories(job):
            totals[category] += 1
            if category in ("results", "admit-cards") or is_active(job, today):
                counts[category] += 1
    return counts, totals


def category_counts(jobs, today=None):
    return category_statistics(jobs, today)[0]
