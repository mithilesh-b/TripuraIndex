"""Site profiles share bounded feed/HTML/PDF readers and conservative field extraction."""
import datetime as dt
from email.utils import parsedate_to_datetime
import json
import os
import re
import shutil
import subprocess
import html
import xml.etree.ElementTree as ET
from types import SimpleNamespace
from urllib.parse import parse_qsl, urlsplit
from bs4 import BeautifulSoup
import feedparser
from .identity import canonical_url, fingerprint
from .catalog import PROFILES
from ..utils.ai import classify_category, classify_district
from ..utils.job_categories import notice_type
from ..utils.news_images import extract_article_image
from ..utils.news_sections import extract_news_section

JOB_WORDS = re.compile(r"recruit|vacanc|advertisement|notification|tpsc|jrbt|trbt|result|answer.?key|merit|admit|hall.?ticket|call.?letter|walk.?in|job.?fair|নিয়োগ|চাকরি|শূন্যপদ|ফলাফল|প্রবেশপত্র", re.I)
SKIP_PATH = re.compile(r"/(?:category|tag|author|login|register|privacy|terms|contact|about|search|wp-admin|wp-login)(?:/|\.|$)", re.I)
DATE = r"(?:\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{4}|\d{1,2}(?:st|nd|rd|th)?[\s-]+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)[\s,/-]+\d{4})"


class ParseError(Exception):
    pass


class ListingPage(ParseError):
    """A navigation/index page should be discovered, never materialised as a job."""


def generic_job_title(title):
    return bool(re.fullmatch(r"(?:online recruitment application(?:\s*\(ora\))?|job[ -]fair|joint recruitment board(?: tripura)?|recruitments?|advertisements?|e[ -]admit card|admit cards?|notifications?|recruitment portal|results?|latest updates?|current recruitments?)", clean(title).strip(" .:|-"), re.I))


def article_url_allowed(url):
    """Known publisher detail routes exclude service menus and category indexes."""
    parts = urlsplit(url)
    host, path = (parts.hostname or "").removeprefix("www."), parts.path.lower()
    if host == "tripuratimes.com":
        return path.startswith("/ttimes/") and path.endswith(".html")
    if host == "tripurainfo.com":
        return path in ("/englishnews.aspx", "/banglakhabar.aspx", "/nationalnewdetails.aspx", "/internationalnews.aspx") and bool(parts.query)
    if host == "jagarantripura.com":
        return bool(re.match(r"/20\d{2}/\d{2}/\d{2}/[^/]+", path))
    if host == "tripurainfoway.com":
        return path.startswith("/news-details/")
    return True


def clean(value):
    value = str(value or "")
    text = BeautifulSoup(value, "html.parser").get_text(" ", strip=True) if "<" in value else html.unescape(value)
    return re.sub(r"\s+", " ", text).strip()


def date_value(value):
    value = clean(value).translate(str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789"))
    value = re.sub(r"(\d)(st|nd|rd|th)\b", r"\1", value, flags=re.I)
    value = re.sub(r"\bSept\b", "Sep", value, flags=re.I)
    for fmt in ("%Y-%m-%d", "%Y/%m/%d", "%d-%m-%Y", "%d/%m/%Y", "%d.%m.%Y", "%d %B %Y", "%d %b %Y", "%d-%B-%Y", "%d-%b-%Y", "%d %B, %Y", "%d %b, %Y"):
        try:
            return dt.datetime.strptime(value, fmt).date().isoformat()
        except ValueError:
            pass
    try:
        return dt.datetime.fromisoformat(value.replace("Z", "+00:00")).date().isoformat()
    except ValueError:
        return None


def published_value(value):
    if not value:
        return None
    try:
        result = dt.datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    except ValueError:
        try:
            result = parsedate_to_datetime(str(value))
        except (ValueError, TypeError):
            day = date_value(value)
            return day + "T00:00:00+00:00" if day else None
    return (result if result.tzinfo else result.replace(tzinfo=dt.timezone.utc)).isoformat()


def is_official(url):
    host = (urlsplit(url).hostname or "").lower().removeprefix("www.")
    return host.endswith((".gov.in", ".nic.in")) or any(profile["official"] and profile["domain"] == host for profile in PROFILES)


def html_title(soup, fallback=""):
    for attrs in ({"property": "og:title"}, {"name": "twitter:title"}):
        element = soup.find("meta", attrs=attrs)
        if element and clean(element.get("content")):
            return clean(element["content"])[:500]
    element = soup.select_one("article h1, main h1, .entry-title, h1")
    return clean(element.get_text(" ", strip=True) if element else fallback or (soup.title.string if soup.title else ""))[:500]


def canonical_from_html(soup, url):
    link = soup.find("link", rel=lambda value: value and "canonical" in value)
    try:
        candidate = canonical_url(link.get("href", ""), url) if link else url
        # Broken canonical tags pointing every story to the homepage must not merge them.
        if urlsplit(candidate).hostname == urlsplit(url).hostname and urlsplit(candidate).path != "/":
            return candidate
    except ValueError:
        pass
    return canonical_url(url)


def official_vacancies(soup, url):
    """Only follow the notice rows on these portals, never their shared menus."""
    parts = urlsplit(url)
    host = (parts.hostname or "").removeprefix("www.")
    path = parts.path.rstrip("/")
    if host == "tripura.gov.in" and path == "/recruitments":
        rows = soup.select("tr:has(td.views-field-title)")
        title_selector, link_selector = "td.views-field-title", 'a[href$=".pdf" i]'
    elif host == "drdo.gov.in" and path == "/drdo/en/offerings/vacancies":
        rows = soup.select(".vacinfogroup")
        title_selector, link_selector = ".vacanciess-desc", '.vacanciess-view-node a[href]'
    else:
        return None
    records = {}
    for row in rows:
        heading = row.select_one(title_selector)
        title = clean(heading.get_text(" ", strip=True)) if heading else ""
        if len(title) < 8:
            continue
        for link in row.select(link_selector):
            try:
                href = canonical_url(link["href"], url)
            except ValueError:
                continue
            dest = urlsplit(href)
            if (dest.hostname or "").removeprefix("www.") != host:
                continue
            if host == "drdo.gov.in" and not dest.path.startswith(path + "/"):
                continue
            href = dest._replace(scheme="https").geturl()
            records[href] = dict(url=href, title=title[:500], kind="jobs")
    if not records:
        raise ParseError("No official vacancy rows found; check the source layout")
    return list(records.values())


def tourism_destination_url(url):
    parts = urlsplit(url)
    query = parse_qsl(parts.query, keep_blank_values=True)
    return (
        parts.scheme == "https"
        and parts.netloc == "ttdcl.tripura.cloud"
        and parts.path == "/single-tour.php"
        and len(query) == 1
        and query[0][0] == "id"
        and re.fullmatch(r"[1-9][0-9]{0,8}", query[0][1]) is not None
    )


def discover_tourism(body, url):
    if canonical_url(url) != "https://ttdcl.tripura.cloud/destination.php":
        raise ParseError("Unrecognized Tripura Tourism directory")
    soup = BeautifulSoup(body, "html.parser")
    destinations = {}
    for heading in soup.select("a[href] h3, h3 a[href]"):
        anchor = heading if heading.name == "a" else heading.find_parent("a", href=True)
        try:
            destination = canonical_url(anchor["href"], url)
        except ValueError:
            continue
        title = clean(heading.get_text(" ", strip=True)).rstrip(".… ")
        if tourism_destination_url(destination) and title:
            destinations[destination] = dict(url=destination, title=title, kind="tourism")
    if not destinations:
        raise ParseError("No official destination links found; check the directory layout")
    return list(destinations.values())


def discover(body, url, kind):
    if kind == "tourism":
        return discover_tourism(body, url)
    text = body.decode("utf-8", errors="replace")
    stripped = text.lstrip()
    candidates = []
    if stripped.startswith(("{", "[")):
        try:
            data = json.loads(text)
        except ValueError:
            raise ParseError("Source returned invalid JSON")

        def walk(node, depth=0):
            if depth > 8 or len(candidates) >= 200:
                return
            if isinstance(node, dict):
                title = node.get("title") or node.get("name") or node.get("subject") or node.get("headline")
                if isinstance(title, dict):
                    title = title.get("rendered")
                link = node.get("url") or node.get("link") or node.get("pdf_url") or node.get("file_url")
                if isinstance(title, str) and isinstance(link, str):
                    try:
                        candidates.append(dict(url=canonical_url(link, url), title=clean(title), kind=kind, published_at=published_value(node.get("date") or node.get("datePublished"))))
                    except ValueError:
                        pass
                for value in node.values():
                    if isinstance(value, (dict, list)):
                        walk(value, depth+1)
            elif isinstance(node, list):
                for value in node[:200]:
                    walk(value, depth+1)
        walk(data)
        return candidates
    if "<rss" in text[:2000].lower() or "<feed" in text[:2000].lower():
        feed = feedparser.parse(body)
        if feed.bozo and not feed.entries:
            raise ParseError("Feed could not be parsed")
        for entry in feed.entries[:200]:
            if entry.get("link") and clean(entry.get("title")):
                try:
                    labels = []
                    for tag in entry.get("tags") or []:
                        if isinstance(tag, dict):
                            label = tag.get("term") or tag.get("label")
                        else:
                            label = getattr(tag, "term", None) or getattr(tag, "label", None)
                        if label and clean(label):
                            labels.append(clean(label)[:120])
                    candidates.append(dict(
                        url=canonical_url(entry.link, url), title=clean(entry.title), kind=kind,
                        published_at=published_value(entry.get("published") or entry.get("updated")),
                        section_labels=list(dict.fromkeys(labels))[:12] or None,
                    ))
                except ValueError:
                    continue
        return candidates
    if "<urlset" in text[:2000] or "<sitemapindex" in text[:2000]:
        if re.search(r"<!DOCTYPE|<!ENTITY", text, re.I):
            raise ParseError("Sitemap DTDs and entities are not supported")
        root = ET.fromstring(body)
        index = root.tag.endswith("sitemapindex")
        for element in list(root)[:200]:
            loc = next((child.text for child in element if child.tag.endswith("loc")), None)
            if loc:
                candidates.append(dict(url=canonical_url(loc, url), title="", kind=kind, role="listing" if index else "item"))
        return candidates
    soup = BeautifulSoup(body, "html.parser")
    if kind == "jobs":
        records = official_vacancies(soup, url)
        if records is not None:
            next_page = soup.select_one('a[rel~="next"][href]')
            if next_page:
                href = canonical_url(next_page["href"], url)
                if urlsplit(href).hostname == urlsplit(url).hostname and urlsplit(href).path == urlsplit(url).path:
                    records.append(dict(url=href, title="", kind=kind, role="listing"))
            return records
    links = soup.select("article a[href], .entry-title a[href], .td-module-title a[href], .post-title a[href], .news-title a[href]") if kind == "news" else []
    if not links:
        links = soup.select("a[href]")
    seen = set()
    for link in links[:1500]:
        title = clean(link.get_text(" ", strip=True) or link.get("title"))
        try:
            href = canonical_url(link["href"], url)
        except ValueError:
            continue
        path = urlsplit(href).path
        if href in seen or href == canonical_url(url) or SKIP_PATH.search(path):
            continue
        seen.add(href)
        pdf = path.lower().endswith(".pdf")
        if kind == "jobs" and re.match(r"(?:notice inviting quotation|quotation invites for|syllabus for|hiring of maruti)", title, re.I):
            continue
        if re.search(r"tender|procurement|auction", title, re.I) and not re.search(r"recruit|vacanc|নিয়োগ", title, re.I):
            continue
        if kind == "news" and (len(title) < 20 or len(title) > 500 or path == "/" or pdf):
            continue
        if kind == "news" and not article_url_allowed(href):
            continue
        if kind != "news" and not (pdf or JOB_WORDS.search(title)):
            continue
        candidates.append(dict(url=href, title=title[:500], kind=kind,
                               role="listing" if kind != "news" and not pdf and (generic_job_title(title) or path == "/") else "item"))
    next_link = soup.find("a", rel=lambda value: value and "next" in value)
    if next_link and next_link.get("href"):
        candidates.append(dict(url=canonical_url(next_link["href"], url), title="", kind=kind, role="listing"))
    if not candidates:
        if soup.select_one("#root, #app, app-root") or "enable javascript" in soup.get_text(" ", strip=True).lower():
            raise ParseError("JavaScript rendering or a public listing API is required")
        raise ParseError("No matching records found; check the source adapter or listing URL")
    return candidates


def extract_fields(text):
    text = text.translate(str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789"))
    fields, evidence, conflicts = {}, {}, {}
    # Explicit extensions take precedence over old dates mentioned in a corrigendum.
    extensions = list(re.finditer(r"(?:extended|revised)[^\n]{0,100}?(?:to|till|until|up\s*to)\s*[:\-]?\s*("+DATE+r")", text, re.I))
    matches = extensions or list(re.finditer(r"(?:last\s+date|closing\s+date|application\s+deadline)[^\n]{0,150}?("+DATE+r")", text, re.I))
    dates = {date_value(match.group(1)) for match in matches} - {None}
    if len(dates) == 1:
        fields["deadline"] = dates.pop()
        evidence["deadline"] = clean(matches[-1].group(0))[:280]
    elif dates:
        conflicts["deadline"] = sorted(dates)
    start = re.search(r"(?:opening\s+date|application\s+start(?:\s+date)?|applications?\s+(?:open|start|commence)[a-z]*\s+(?:on|from))[^\n]{0,100}?("+DATE+r")", text, re.I)
    if start and date_value(start.group(1)):
        fields["application_start"] = date_value(start.group(1))
        evidence["application_start"] = clean(start.group(0))[:280]
    vacancy = re.search(r"(?:total\s+vacancies|no\.?\s+of\s+(?:posts|vacancies))\s*[:\-]?\s*(\d{1,5})\b|\b(\d{1,5})\s+(?:posts|vacancies)\b", text, re.I)
    if vacancy:
        fields["vacancies"] = int(vacancy.group(1) or vacancy.group(2))
        evidence["vacancies"] = clean(vacancy.group(0))
    for key, label in (("advertisement_no", r"advertisement\s*(?:no\.?|number)|advt\.?\s*no\.?") ,
                       ("organization", r"organisation|organization|hiring\s+department"),
                       ("post_name", r"post\s+name|name\s+of\s+(?:the\s+)?post"),
                       ("qualification", r"educational\s+qualifications?|essential\s+qualifications?|qualifications?"),
                       ("age_limit", r"age\s+limit"), ("salary", r"salary|pay\s+scale|remuneration"),
                       ("fee", r"application\s+fee"), ("selection_process", r"selection\s+process"),
                       ("location", r"job\s+location|place\s+of\s+posting")):
        match = re.search(r"(?:"+label+r")[ \t]*[:\-][ \t]*(?:\r?\n[ \t]*)?([^\r\n]{2,300})", text, re.I)
        if match:
            fields[key] = clean(match.group(1))[:300]
            evidence[key] = clean(match.group(0))[:320]
    if "advertisement_no" in fields:
        fields["advertisement_no"] = fields["advertisement_no"].split(" Date")[0].strip()
        year = re.search(r"\b(20\d{2})\b", fields["advertisement_no"])
        if year:
            fields["recruitment_year"] = year.group(1)
    return fields, {"fields": evidence, "conflicts": conflicts}


def pdf_text(body):
    try:
        import pymupdf
        with pymupdf.open(stream=body, filetype="pdf") as document:
            if document.is_encrypted:
                raise ParseError("Password-protected PDF requires manual review")
            if len(document) > 150:
                raise ParseError("PDF exceeds the page limit")
            pages = [page.get_text() for page in document]
            method = "text"
            if sum(len(page.strip()) for page in pages) < 80 and os.getenv("INGESTION_OCR_ENABLED", "true").lower() == "true" and shutil.which("tesseract"):
                pages = []
                for page in list(document)[:10]:
                    image = page.get_pixmap(dpi=130).tobytes("png")
                    process = subprocess.run(["tesseract", "stdin", "stdout", "-l", os.getenv("INGESTION_OCR_LANG", "eng")], input=image, capture_output=True, timeout=25, check=True)
                    pages.append(process.stdout.decode("utf-8", errors="replace"))
                method = "ocr"
            return "\n".join(pages)[:120_000], len(document), method
    except ParseError:
        raise
    except Exception:
        raise ParseError("PDF extraction failed; document requires review")


def extract(response, config, *, title_hint="", hints=None):
    settings = config
    url = canonical_url(response.url)
    kind = (hints or {}).get("kind") or settings.get("kind", "news")
    if kind == "tourism":
        if not tourism_destination_url(url):
            raise ParseError("Unrecognized Tripura Tourism detail page")
        soup = BeautifulSoup(response.body, "html.parser")
        heading = soup.select_one("h3.accessibility-plugin-ac.myColTxt")
        title = clean(heading.get_text(" ", strip=True)) if heading else ""
        if not title or len(title) > 160:
            raise ParseError("Missing official destination name")
        # Publish directory metadata. Photo rights and visitor notes are reviewed separately.
        return dict(kind=kind, title=title, source_url=url, canonical_url=url), [], None
    pdf = response.body[:4] == b"%PDF"
    drdo = (urlsplit(url).hostname in ("drdo.gov.in", "www.drdo.gov.in")
            and urlsplit(url).path.startswith("/drdo/en/offerings/vacancies/") and not pdf)
    links, application_links, document, soup = [], [], None, None
    if pdf:
        text, pages, method = pdf_text(response.body)
        title = clean(title_hint)
        if not title or generic_job_title(title):
            title = " ".join(clean(line) for line in text.splitlines()[:8] if clean(line))[:350] or title
        kind = "job" if kind == "jobs" else kind
        document = dict(url=url, page_count=pages, extraction_method=method)
        published = None
        canonical = url
    else:
        soup = BeautifulSoup(response.body, "html.parser")
        image_meta = extract_article_image(soup, url) if kind == "news" else None
        title = html_title(soup, title_hint)
        if drdo:
            # DRDO's H1 is its organisation name. The document title identifies the post.
            title = clean(soup.title.get_text(" ", strip=True).split("|")[0]) if soup.title else ""
            if not title or title.lower() in ("vacancies", "drdo", "defence research and development organisation"):
                raise ParseError("Missing DRDO notice title")
        if kind in ("job", "jobs") and (generic_job_title(title) or urlsplit(url).path == "/"):
            raise ListingPage("Recruitment index page requires link discovery")
        if kind == "news" and not article_url_allowed(url):
            raise ParseError("Navigation or service page is not a news article")
        main = soup.select_one("article, main, .entry-content, #content") or soup.body or soup
        for node in main.select("script, style, nav, footer, header, form"):
            node.decompose()
        text = main.get_text("\n", strip=True)[:120_000]
        date = soup.find("meta", attrs={"property": "article:published_time"}) or soup.find("meta", attrs={"name": "date"})
        time = soup.find("time", datetime=True)
        published = published_value(date.get("content") if date else time.get("datetime") if time else (hints or {}).get("published_at"))
        canonical = canonical_from_html(soup, url)
        for anchor in main.select("a[href]")[:500]:
            try:
                href = canonical_url(anchor["href"], url)
            except ValueError:
                continue
            label = clean(anchor.get_text(" ", strip=True))
            if urlsplit(href).path.lower().endswith(".pdf") and (kind != "news" or JOB_WORDS.search(title)):
                links.append(dict(url=href, title=label if len(label) > 12 else title, kind="job"))
            elif is_official(href) and re.search(r"apply\s*(?:online|now|here)|online\s+application", label, re.I):
                application_links.append(href)
        kind = "job" if kind == "jobs" else kind
    if len(title) < 8:
        raise ParseError("Document has no usable title")
    if any(marker in title.lower() for marker in ("access denied", "just a moment", "404 not found", "enable javascript")):
        raise ParseError("Source returned an access or application shell page")
    payload = dict(kind=kind, title=title, source_url=url, canonical_url=canonical,
                   published_at=published, district_slug=classify_district(title),
                   publisher=settings.get("name", "Source"))
    if kind == "news":
        payload["category"] = classify_category(title)
        section, is_top, publisher_section = extract_news_section(
            soup, url, (hints or {}).get("section_labels"),
        )
        if section:
            payload["section"] = section
        if is_top:
            payload["is_top"] = True
        if publisher_section:
            payload["publisher_section"] = publisher_section
        if image_meta:
            payload["image_url"] = image_meta["image_url"]
            payload["image_source"] = image_meta["image_source"]
            payload["image_alt_text"] = image_meta.get("image_alt_text") or title
            payload["image_credit"] = payload.get("publisher") or settings.get("name") or "Publisher"
        # Publisher article prose remains omitted; only the featured image
        # metadata is carried for bounded storage and credited display.
        return payload, links, None
    fields, evidence = extract_fields(text)
    if drdo:
        for field, label in (("application_start", "Start Date"), ("deadline", "End Date")):
            match = re.search(label + r"\s*:?\s*(" + DATE + r")", text, re.I)
            day = date_value(match.group(1)) if match else None
            if not day:
                continue
            if fields.get(field) and fields[field] != day:
                evidence["conflicts"][field] = [fields[field], day]
            else:
                fields[field] = day
                evidence["fields"][field] = clean(match.group(0))
        links = [link for link in links if urlsplit(link["url"]).path.startswith("/drdo/sites/default/files/vacancy/")]
    payload.update(fields)
    payload["evidence"] = evidence
    payload["district_slug"] = classify_district(title + " " + (payload.get("location") or ""))
    if not payload.get("organization"):
        for profile in PROFILES:
            if (urlsplit(url).hostname or "").removeprefix("www.") == profile["domain"] and profile.get("organisation"):
                payload["organization"] = profile["organisation"]
                break
    if not payload.get("organization"):
        for phrase, name in (("tripura public service commission", "Tripura Public Service Commission"), ("joint recruitment board", "Joint Recruitment Board Tripura"), ("teachers recruitment board", "Teachers Recruitment Board Tripura")):
            if phrase in text[:5000].lower():
                payload["organization"] = name
                break
    payload["job_type"] = "government" if is_official(url) else "private" if re.search(r"private|walk[\s-]*in|job[\s-]*fair", title, re.I) else None
    payload["notice_type"] = notice_type(SimpleNamespace(title=title, post_name=payload.get("post_name"), evidence={}))
    if pdf:
        payload["notification_url"] = url
        payload["document_hash"] = fingerprint(response.body)
        # Candidate lists remain linked documents, not a copied candidate database.
        document["text_excerpt"] = text[:4000] if payload["notice_type"] == "recruitment" else None
        document["title"] = title
    elif links:
        official = next((link for link in links if is_official(link["url"]) and not re.search(r"recruitment rules|syllabus|instructions", link["title"], re.I)), None)
        if official:
            payload["notification_url"] = official["url"]
    if application_links:
        payload["apply_url"] = application_links[0]
    if published and not payload.get("recruitment_year"):
        payload["recruitment_year"] = published[:4]
    # DRDO's detail page is the record. Link the attachment without importing
    # forms, candidate lists or supporting PDFs as additional vacancies.
    return payload, [] if drdo else links, document
