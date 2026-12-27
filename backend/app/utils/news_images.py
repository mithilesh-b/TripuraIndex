"""Publisher news-image metadata extraction, validation and storage helpers."""
import datetime as dt
import hashlib
import io
import json
from urllib.parse import urljoin, urlsplit

from bs4 import BeautifulSoup

MAX_IMAGE_BYTES = 5_000_000
MAX_IMAGE_PIXELS = 30_000_000
IMAGE_STATUS_STORED = "stored"
IMAGE_STATUS_FAILED = "failed"
IMAGE_STATUS_UNAVAILABLE = "unavailable"
IMAGE_PERMISSION_STORED = "publisher_image_stored"
IMAGE_PERMISSION_FAILED = "publisher_image_unavailable"
IMAGE_PERMISSION_NOT_REQUESTED = "not_requested"
_IMAGE_TYPES = {
    "JPEG": "image/jpeg",
    "PNG": "image/png",
    "WEBP": "image/webp",
    "GIF": "image/gif",
    "AVIF": "image/avif",
}


def _absolute_http_url(base_url, value):
    if not isinstance(value, str):
        return None
    value = value.strip()
    if not value or value.lower().startswith(("data:", "blob:", "javascript:")):
        return None
    try:
        url = urljoin(base_url, value)
        parts = urlsplit(url)
    except ValueError:
        return None
    if parts.scheme.lower() not in ("http", "https") or not parts.hostname:
        return None
    return url


def _meta_value(soup, *attributes):
    for attrs in attributes:
        tag = soup.find("meta", attrs=attrs)
        if tag and tag.get("content"):
            value = tag["content"].strip()
            if value:
                return value
    return None


def _json_ld_images(node, found, depth=0):
    if depth > 12:
        return
    if isinstance(node, dict):
        for key in ("image", "thumbnailUrl"):
            if key in node:
                value = node[key]
                values = value if isinstance(value, list) else [value]
                for item in values:
                    if isinstance(item, str):
                        found.append(item)
                    elif isinstance(item, dict):
                        for candidate in ("url", "contentUrl", "thumbnailUrl"):
                            if isinstance(item.get(candidate), str):
                                found.append(item[candidate])
                                break
        for value in node.values():
            if isinstance(value, (dict, list)):
                _json_ld_images(value, found, depth + 1)
    elif isinstance(node, list):
        for item in node[:50]:
            _json_ld_images(item, found, depth + 1)


def extract_article_image(soup, page_url):
    """Read featured-image metadata (og/twitter/link/JSON-LD) from an article page."""
    if isinstance(soup, (str, bytes)):
        soup = BeautifulSoup(soup, "html.parser")

    alt = _meta_value(
        soup,
        {"property": "og:image:alt"},
        {"name": "twitter:image:alt"},
    )
    candidates = []
    for attrs, source in (
        ({"property": "og:image"}, "og:image"),
        ({"property": "og:image:url"}, "og:image"),
        ({"property": "og:image:secure_url"}, "og:image"),
        ({"name": "twitter:image"}, "twitter:image"),
        ({"name": "twitter:image:src"}, "twitter:image"),
    ):
        value = _meta_value(soup, attrs)
        if value:
            candidates.append((value, source))
    link = soup.find("link", rel=lambda value: value and "image_src" in value)
    if link and link.get("href"):
        candidates.append((link["href"], "link:image_src"))
    for script in soup.find_all("script", attrs={"type": "application/ld+json"}):
        text = script.string or script.get_text() or ""
        if not text.strip():
            continue
        try:
            data = json.loads(text)
        except (TypeError, ValueError):
            continue
        found = []
        _json_ld_images(data, found)
        candidates.extend((value, "json-ld") for value in found)

    for value, source in candidates:
        image_url = _absolute_http_url(page_url, value)
        if image_url:
            return {
                "image_url": image_url,
                "image_source": source,
                "image_alt_text": alt,
            }
    return None


def validate_image_bytes(body):
    """Validate image bytes with Pillow and return normalized metadata, or None."""
    if not body or len(body) > MAX_IMAGE_BYTES:
        return None
    try:
        from PIL import Image

        with Image.open(io.BytesIO(body)) as image:
            image_format = (image.format or "").upper()
            content_type = Image.MIME.get(image_format) or _IMAGE_TYPES.get(image_format)
            width, height = image.size
            if not content_type or width < 64 or height < 64 or width * height > MAX_IMAGE_PIXELS:
                return None
            image.verify()
    except Exception:
        return None
    return {
        "content_type": content_type,
        "width": int(width),
        "height": int(height),
        "byte_size": len(body),
        "sha256": hashlib.sha256(body).hexdigest(),
        "data": body,
    }


def fetch_validated_image(fetcher, image_url, *, max_bytes=MAX_IMAGE_BYTES):
    """Fetch one bounded image through an existing Fetcher and validate its bytes.

    Image CDNs are often on a publisher subdomain (for example
    media.jagarantripura.com). The exact public hostname from the page metadata
    is allowed for this request only, while the Fetcher still applies DNS,
    robots, redirect and response-size checks.
    """
    if not image_url:
        return None
    try:
        host = (urlsplit(image_url).hostname or "").lower().rstrip(".")
    except ValueError:
        return None
    if not host:
        return None
    allowed = getattr(fetcher, "allowed_hosts", None)
    appended = False
    if isinstance(allowed, list):
        from ..ingestion.fetcher import host_allowed
        if not host_allowed(host, allowed):
            allowed.append(host)
            appended = True
    try:
        response = fetcher.get(image_url, max_bytes=max_bytes)
        if getattr(response, "status", None) != 200:
            return None
        return validate_image_bytes(response.body)
    except Exception:
        return None
    finally:
        if appended:
            try:
                allowed.remove(host)
            except ValueError:
                pass


def store_news_image(db, record, image):
    """Insert or replace the stored image bytes for a News record."""
    from .. import models as M

    digest = image.get("sha256") or hashlib.sha256(image["data"]).hexdigest()
    existing = db.get(M.NewsImage, record.id)
    if existing is None:
        existing = M.NewsImage(news_id=record.id)
        db.add(existing)
    existing.content_type = image["content_type"]
    existing.data = image["data"]
    existing.byte_size = image.get("byte_size") or len(image["data"])
    existing.sha256 = digest
    existing.width = image.get("width")
    existing.height = image.get("height")
    existing.source_url = image.get("source_url") or getattr(record, "image_url", None)
    existing.fetched_at = dt.datetime.now(dt.timezone.utc)
    return existing
