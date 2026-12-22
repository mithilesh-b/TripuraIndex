"""Stable resource identities and fingerprints; no title-only fuzzy merging."""
import hashlib
import json
import re
import unicodedata
from urllib.parse import parse_qsl, quote, urlencode, urlsplit, urlunsplit

TRACKING = {"fbclid", "gclid", "dclid", "msclkid", "mc_cid", "mc_eid"}


def canonical_url(url, base=None):
    from urllib.parse import urljoin
    url = str(url).strip().replace("\\", "/")
    if base:
        url = urljoin(base, url)
    parts = urlsplit(str(url).strip())
    if parts.scheme.lower() not in ("http", "https") or not parts.hostname or parts.username or parts.password:
        raise ValueError("Expected a public HTTP(S) URL without credentials")
    host = parts.hostname.lower().rstrip(".").encode("idna").decode("ascii")
    port = parts.port
    netloc = f"[{host}]" if ":" in host else host
    if port and port != (443 if parts.scheme.lower() == "https" else 80):
        netloc += f":{port}"
    query = [(key, value) for key, value in parse_qsl(parts.query, keep_blank_values=True)
             if not key.lower().startswith("utm_") and key.lower() not in TRACKING]
    path = quote(parts.path or "/", safe="/%:@!$&'()*+,;=-._~")
    return urlunsplit((parts.scheme.lower(), netloc, path, urlencode(sorted(query)), ""))


def url_identity(url):
    """Transport and www aliases share an identity, while record IDs stay intact."""
    parts = urlsplit(canonical_url(url))
    query = parse_qsl(parts.query, keep_blank_values=True)
    host = parts.hostname.removeprefix("www.")
    if host == "tripurainfo.com" and parts.path.lower().endswith(".aspx"):
        # This publisher's optional title is decorative; the numeric ID selects
        # the story. Preserve all the actual ASP record IDs.
        query = [(key.lower(), value) for key, value in query if key.lower() != "title"]
    return urlunsplit(("", host, parts.path, urlencode(sorted(query)), ""))


def fingerprint(value):
    if not isinstance(value, bytes):
        value = json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(",", ":"), default=str).encode("utf-8")
    return hashlib.sha256(value).hexdigest()


def normalise(value):
    value = unicodedata.normalize("NFKC", str(value or "")).casefold()
    return " ".join(re.findall(r"\w+", value))


def organisation_key(value):
    key = normalise(value)
    aliases = {"tripura public service commission": "tpsc", "joint recruitment board tripura": "jrbt",
               "teachers recruitment board tripura": "trbt", "teachers recruitment board": "trbt"}
    return aliases.get(key, key)


def identities(payload):
    kind = payload["kind"]
    prefix = f"job:{payload.get('notice_type', 'recruitment')}" if kind == "job" else kind
    values = []
    for key in ("canonical_url", "source_url", "notification_url"):
        if payload.get(key):
            values.append(f"{prefix}:url:{canonical_url(payload[key])}")
            values.append(f"{prefix}:resource:{url_identity(payload[key])}")
    # Same recruitment can be reported by several secondary sites. Only merge a
    # business identity when its employer, advert, post and year are all known.
    if kind == "job":
        fields = [organisation_key(payload.get("organization")), normalise(payload.get("advertisement_no")),
                  normalise(payload.get("post_name")), str(payload.get("recruitment_year") or "")]
        if all(fields):
            values.append("job:advert:" + "|".join(fields + [payload.get("notice_type", "recruitment")]))
        if payload.get("document_hash"):
            values.append(prefix + ":document:" + payload["document_hash"])
    return list(dict.fromkeys(values))


def semantic_payload(payload):
    # Fetch times, ETags and page layout do not create content revisions.
    ignored = {"last_checked_at", "fetched_at", "etag", "last_modified", "discovered_from", "document_hash"}
    return {key: value for key, value in payload.items() if key not in ignored}
