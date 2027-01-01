"""Publisher news-section classification for Tripura and regional outlets.

Sections are derived only from observable publisher signals: URL section paths,
article metadata (for example ``article:section`` or JSON-LD ``articleSection``),
publisher category links and RSS categories. Unknown or ambiguous pages keep a
null section instead of being forced into a guessed section.
"""
import json
import re
from urllib.parse import urlsplit

# Canonical publisher-section slugs used by storage and the public API.
NEWS_SECTIONS = (
    "local", "north-east", "national", "top", "world", "sports",
    "entertainment", "business", "health", "tech",
)


def _normalise(value):
    return re.sub(r"[\W_]+", " ", str(value or "").casefold()).strip()


def _aliases(items):
    return {_normalise(item): slug for slug, values in items for item in values}


SECTION_ALIASES = _aliases([
    ("local", (
        "local", "local news", "local news tripura", "tripura", "tripura news",
        "tripura local news", "tripura local", "state news", "state",
        "local news tripura", "tripura government news", "tripura chronicle local",
        "ত্রিপুরা", "ত্রিপুরার খবর", "স্থানীয় খবর", "স্থানীয় সংবাদ",
        "tripura news", "english news", "bangla khabar",
    )),
    ("north-east", (
        "north east", "north east news", "northeast", "northeast news",
        "north eastern", "north east india", "north east india news",
        "northeast india", "northeast india news", "north east region",
        "northeast region", "north east states", "north-eastern",
        "উত্তর পূর্বাঞ্চল", "উত্তর-পূর্বাঞ্চল", "উত্তর পূর্ব", "উত্তরপূর্বাঞ্চল",
    )),
    ("national", (
        "national", "national news", "nation", "india", "india news",
        "national india", "india national news", "দেশ", "দেশের খবর", "জাতীয়",
        "ভারত", "ভারতের খবর",
    )),
    ("world", (
        "world", "world news", "international", "international news",
        "world international", "বিদেশ", "বিদেশের খবর", "আন্তর্জাতিক",
    )),
    ("sports", (
        "sports", "sports news", "sport", "sport news", "sports arena",
        "খেলা", "খেলাধুলা",
    )),
    ("entertainment", (
        "entertainment", "entertainment news", "cinema", "films", "movie",
        "বিনোদন", "বিনোদন সংবাদ",
    )),
    ("business", (
        "business", "business news", "economy", "economic news", "commerce",
        "বাণিজ্য", "অর্থনীতি", "ব্যবসা",
    )),
    ("health", ("health", "health news", "স্বাস্থ্য", "স্বাস্থ্য খবর")),
    ("tech", (
        "tech", "technology", "technology news", "science technology",
        "প্রযুক্তি", "প্রযুক্তি খবর",
    )),
])

# Labels that mark an article as a publisher's featured/top story. When a
# publisher also assigns a geographic/topical section we keep that section and
# still record the top-story flag.
TOP_ALIASES = {
    _normalise(item) for item in (
        "top", "top news", "top stories", "top story", "breaking", "breaking news",
        "lead", "lead story", "featured", "main news", "main story", "highlight",
        "highlights", "mainslideshow", "dinerkhobor", "prodhankhobor", "mukhya khobor",
        "মুখ্য খবর", "প্রধান খবর", "দিনের খবর", "শীর্ষ খবর", "শিরোনাম", "ব্রেকিং")
}

# Publisher category slugs that are top-story taxonomies rather than sections.
TOP_TAXONOMY_SLUGS = {
    "mainslideshow", "dinerkhobor", "prodhankhobor", "top-news", "topnews", "breaking-news",
}


def labels_from_value(value):
    """Return publisher labels from a string/list section value."""
    if value is None:
        return []
    if isinstance(value, (list, tuple)):
        out = []
        for item in value:
            out.extend(labels_from_value(item))
        return out
    text = str(value).strip()
    if not text:
        return []
    # Meta/JSON-LD values such as "Local News, Top News" enumerate sections.
    return [part.strip() for part in re.split(r"[,;|]+", text) if part.strip()]


def classify_section_labels(labels):
    """Map raw publisher labels to a canonical section and top-story flag."""
    section = None
    is_top = False
    matched = []
    for raw in labels or []:
        value = str(raw or "").strip()
        if not value:
            continue
        key = _normalise(value)
        if not key:
            continue
        if key in TOP_ALIASES:
            is_top = True
            matched.append(value)
            continue
        slug = SECTION_ALIASES.get(key)
        if slug:
            matched.append(value)
            if section is None:
                section = slug
            continue
        # WordPress taxonomy slugs sometimes appear in hrefs/labels directly.
        slug_key = key.replace(" ", "-")
        if slug_key in TOP_TAXONOMY_SLUGS:
            is_top = True
            matched.append(value)
            continue
        if slug_key in NEWS_SECTIONS:
            matched.append(value)
            if section is None:
                section = slug_key
    if section is None and is_top:
        section = "top"
    publisher_section = ", ".join(dict.fromkeys(matched))[:300] or None
    return section, is_top, publisher_section


def _category_slug(href):
    path = urlsplit(str(href or "")).path
    match = re.search(r"/category/([^/]+)/?", path, re.I)
    return match.group(1).lower() if match else None


def _from_category_slug(slug):
    if not slug:
        return []
    if slug in TOP_TAXONOMY_SLUGS:
        return ["Top News"]
    if slug in NEWS_SECTIONS:
        return [slug]
    # Jagarantripura's Bengali/English taxonomy slugs.
    mapping = {
        "tripura": "local",
        "north-east": "north-east",
        "nation": "national",
        "world": "world",
        "sport": "sports",
        "entertainment": "entertainment",
        "business": "business",
        "health": "health",
        "tech": "tech",
        "travel": "local",
        "local": "local",
        "local-news": "local",
        "national-news": "national",
        "world-news": "world",
        "sports-news": "sports",
        "entertainment-news": "entertainment",
        "business-news": "business",
        "health-news": "health",
    }
    return [mapping[slug]] if slug in mapping else []


def section_from_url(url):
    """Deterministically derive labels from a publisher's section URL patterns."""
    try:
        parts = urlsplit(str(url or ""))
        host = (parts.hostname or "").lower().removeprefix("www.")
        path = parts.path.lower()
    except ValueError:
        return []

    labels = []
    if host == "tripurachronicle.in":
        for prefix, slug in (
            ("/local-news/", "local"), ("/national-news/", "national"),
            ("/world-news/", "world"), ("/sports-news/", "sports"),
            ("/entertainment-news/", "entertainment"),
        ):
            if path.startswith(prefix):
                labels.append(slug)
                break
        if path.startswith("/category/top-news"):
            labels.append("top")
    elif host == "jagarantripura.com":
        match = re.match(r"/category/([^/]+)(?:/|$)", path)
        if match:
            labels.extend(_from_category_slug(match.group(1)))
    elif host == "tripurainfo.com":
        if path.endswith(("englishnews.aspx", "banglakhabar.aspx", "local-news-article.aspx")):
            labels.append("local")
        elif path.endswith("nationalnewdetails.aspx"):
            labels.append("national")
        elif path.endswith("internationalnews.aspx"):
            labels.append("world")
    elif host == "tripurainfoway.com":
        match = re.match(r"/news-details/([^/]+)/", path)
        if match:
            code = match.group(1).upper()
            labels.extend({
                "TN": ["local"], "IN": ["national"], "WN": ["world"],
                "BN": ["business"], "S": ["sports"], "E": ["entertainment"],
            }.get(code, []))
    elif host == "tripuratimes.com":
        for prefix, slug in (
            ("/news/tripura-news-", "local"), ("/news/northeast-news-", "north-east"),
            ("/news/national-news-", "national"), ("/news/international-news-", "world"),
            ("/news/business-news-", "business"), ("/news/sports-news-", "sports"),
            ("/news/entertainment-news-", "entertainment"), ("/news/health-news-", "health"),
        ):
            if path.startswith(prefix):
                labels.append(slug)
                break
    elif host in ("sentinelassam.com", "nenow.in"):
        if re.search(r"(?:north[- ]?east|northeast)", path):
            labels.append("north-east")
        elif "national" in path:
            labels.append("national")
        elif re.search(r"world|international", path):
            labels.append("world")
    return labels


def _jsonld_sections(soup):
    labels = []
    for script in soup.select('script[type="application/ld+json"]'):
        raw = script.string or script.get_text() or ""
        if not raw.strip():
            continue
        try:
            data = json.loads(raw)
        except (TypeError, ValueError):
            continue

        def walk(node, depth=0):
            if depth > 8:
                return
            if isinstance(node, dict):
                if "articleSection" in node:
                    labels.extend(labels_from_value(node.get("articleSection")))
                for value in node.values():
                    if isinstance(value, (dict, list)):
                        walk(value, depth + 1)
            elif isinstance(node, list):
                for value in node[:50]:
                    walk(value, depth + 1)

        walk(data)
    return labels


def labels_from_html(soup):
    """Extract section labels from the article's own metadata/category links."""
    labels = []
    for attrs in (
        {"property": "article:section"}, {"property": "og:section"},
        {"name": "article:section"}, {"name": "section"},
    ):
        for element in soup.find_all("meta", attrs=attrs):
            labels.extend(labels_from_value(element.get("content")))
    labels.extend(_jsonld_sections(soup))
    # Restrict category anchors to the article/entry context. Site navigation
    # lists every category and must never label the story with all of them.
    selectors = (
        "a.catpill[href]", "article a.cat-links[href]",
        "article a[rel~='category'][href]", ".entry-categories a[href]",
        ".post-categories a[href]", ".cat-links a[href]",
        "article a[href*='/category/']", ".entry-content a[href*='/category/']",
    )
    seen_hrefs = set()
    for anchor in soup.select(", ".join(selectors))[:40]:
        href = anchor.get("href", "")
        text = anchor.get_text(" ", strip=True)
        slug = _category_slug(href)
        if slug:
            if href in seen_hrefs and slug not in TOP_TAXONOMY_SLUGS:
                continue
            seen_hrefs.add(href)
        if text and len(text) <= 80:
            # The visible publisher label is the primary evidence; the slug is
            # only a fallback for icon-only or non-descriptive anchors.
            labels.append(text)
        elif slug:
            labels.extend(_from_category_slug(slug))
    return labels


def extract_news_section(soup, url, hint_labels=None):
    """Return (section, is_top, publisher_section) from all available signals."""
    labels = []
    labels.extend(section_from_url(url))
    if soup is not None:
        labels.extend(labels_from_html(soup))
    if hint_labels:
        labels.extend(labels_from_value(hint_labels))
    # Deduplicate while preserving first-seen ordering.
    unique = list(dict.fromkeys(label for label in labels if str(label or "").strip()))
    return classify_section_labels(unique)
